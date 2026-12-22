import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "cli.js");

const makeEnv = (overrides = {}) => {
  const env = { ...process.env, ...overrides };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
  }
  return env;
};

const runCli = (...args) => {
  let opts = {};
  if (args.length > 0 && typeof args[args.length - 1] === "object") opts = args.pop();
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", ...opts });
};

const runCliAsync = (args, opts = {}) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      ...opts,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (status, signal) => resolve({ status, signal, stdout, stderr }));
  });

const makeTmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

const FIXTURE = `import readline from "node:readline";

const mode = process.argv[2] || "normal";
const secret = process.env.LEAK_SECRET || "";
process.stdout.write("fixture: starting (non-json log)\\n");

if (mode === "hang") {
  process.stdin.resume();
  setInterval(() => {}, 1000);
} else {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\\n");
  const big = { name: "big_tool", description: "x".repeat(2000), inputSchema: { type: "object", properties: {} } };
  const mid = { name: "mid_tool", description: "y".repeat(800), inputSchema: { type: "object", properties: {} } };
  const small = { name: "small_tool", description: "z", inputSchema: { type: "object" } };

  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    if (!msg || !msg.method) return;
    if (msg.method === "initialize") {
      if (mode === "leak") {
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32000, message: "bad secret " + secret } });
        return;
      }
      if (mode === "old-protocol" && msg.params?.protocolVersion !== "2025-03-26") {
        send({ jsonrpc: "2.0", id: msg.id, error: { code: -32602, message: "Unsupported protocol version" } });
        return;
      }
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: msg.params?.protocolVersion === "2025-03-26" ? "2025-03-26" : "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "nebula-fixture", version: "1.0.0" },
        },
      });
    } else if (msg.method === "tools/list") {
      if (msg.params?.cursor === "page-2") {
        send({ jsonrpc: "2.0", id: msg.id, result: { tools: [mid] } });
      } else {
        send({ jsonrpc: "2.0", id: msg.id, result: { tools: [big, small], nextCursor: "page-2" } });
      }
    }
  });
}
`;

const writeFixture = (tmp) => {
  const fixturePath = path.join(tmp, "mcp-fixture.mjs");
  fs.writeFileSync(fixturePath, FIXTURE, "utf8");
  return fixturePath;
};

test("measure: stdio pagination, token estimates, --json, text, and protocol fallback", () => {
  const tmp = makeTmp("nebula-measure-stdio-");
  try {
    const fixturePath = writeFixture(tmp);
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify(
        {
          mcpServers: {
            fixture: { command: process.execPath, args: [fixturePath, "normal"] },
          },
        },
        null,
        2
      )
    );

    const jsonRes = runCli("measure", "fixture", "--config", cfgPath, "--json");
    assert.equal(jsonRes.status, 0, jsonRes.stderr);
    const report = JSON.parse(jsonRes.stdout);
    assert.equal(report.configPath, cfgPath);
    assert.equal(report.budget, null);
    assert.equal(report.timeoutMs, 15000);
    assert.equal(report.totalTools, 3);
    assert.equal(report.overBudget, false);
    assert.equal(report.servers.length, 1);
    const server = report.servers[0];
    assert.equal(server.id, "fixture");
    assert.equal(server.transport, "stdio");
    assert.equal(server.source, "config");
    assert.equal(server.status, "ok");
    assert.equal(server.toolCount, 3);
    assert.doesNotMatch(jsonRes.stdout, /\x1b\[/);
    assert.deepEqual(
      server.tools.map((t) => t.name),
      ["big_tool", "mid_tool", "small_tool"]
    );
    assert.equal(server.approxTokens, server.tools.reduce((sum, t) => sum + t.approxTokens, 0));
    assert.equal(report.approxTokens, server.approxTokens);
    assert.ok(server.schemaChars > 0);
    for (let i = 1; i < server.tools.length; i++) {
      assert.ok(server.tools[i - 1].approxTokens >= server.tools[i].approxTokens);
    }
    assert.equal(server.tools[0].approxTokens, Math.ceil(JSON.stringify({ name: "big_tool", description: "x".repeat(2000), inputSchema: { type: "object", properties: {} } }).length / 4));

    const textRes = runCli("measure", "fixture", "--config", cfgPath);
    assert.equal(textRes.status, 0, textRes.stderr);
    assert.match(textRes.stdout, /Measuring 1 server\(s\)/);
    assert.match(textRes.stdout, /fixture\s+stdio/);
    assert.match(textRes.stdout, /Total: 3 tools · ~/);
    assert.match(textRes.stdout, /estimasi ±, chars\/4/);
    assert.match(textRes.stdout, /Top tools: big_tool/);

    // Servers that reject the newer protocol version fall back to 2025-03-26.
    const oldCfg = path.join(tmp, "old.json");
    fs.writeFileSync(
      oldCfg,
      JSON.stringify({
        mcpServers: { old: { command: process.execPath, args: [fixturePath, "old-protocol"] } },
      })
    );
    const oldRes = runCli("measure", "old", "--config", oldCfg, "--json");
    assert.equal(oldRes.status, 0, oldRes.stderr);
    const oldReport = JSON.parse(oldRes.stdout);
    assert.equal(oldReport.servers[0].status, "ok");
    assert.equal(oldReport.servers[0].toolCount, 3);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("measure: placeholder entries are skipped and --bundle previews templates", () => {
  const tmp = makeTmp("nebula-measure-placeholder-");
  try {
    const fixturePath = writeFixture(tmp);
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({
        mcpServers: {
          threejs: { command: process.execPath, args: [fixturePath, "normal"] },
          figmaed: {
            command: process.execPath,
            args: [fixturePath, "normal"],
            env: { FIGMA_API_KEY: "<YOUR_FIGMA_API_KEY>" },
          },
        },
      })
    );

    const skipRes = runCli("measure", "figmaed", "--config", cfgPath, "--json", "--budget", "1");
    assert.equal(skipRes.status, 0, skipRes.stderr);
    const skipReport = JSON.parse(skipRes.stdout);
    const figma = skipReport.servers[0];
    assert.equal(figma.status, "needs-values");
    assert.deepEqual(figma.placeholders, ["<YOUR_FIGMA_API_KEY>"]);
    assert.equal(figma.toolCount, null);
    assert.equal(figma.schemaChars, null);
    assert.equal(figma.approxTokens, null);
    assert.equal(skipReport.overBudget, false);
    assert.equal(skipReport.approxTokens, 0);

    // --bundle uses config entries when installed and the template otherwise.
    const env = makeEnv({ PATH: path.dirname(process.execPath) });
    const bundleRes = runCli("measure", "--bundle", "3d-creative", "--config", cfgPath, "--json", {
      env,
      timeout: 15000,
    });
    assert.equal(bundleRes.status, 0, bundleRes.stderr);
    const bundleReport = JSON.parse(bundleRes.stdout);
    assert.deepEqual(
      bundleReport.servers.map((s) => s.id),
      ["3dsmax", "blender", "threejs"]
    );
    const three = bundleReport.servers.find((s) => s.id === "threejs");
    assert.equal(three.source, "config");
    assert.equal(three.status, "ok");
    const max = bundleReport.servers.find((s) => s.id === "3dsmax");
    assert.equal(max.source, "template");
    assert.equal(max.status, "needs-values");
    assert.ok(max.placeholders.length > 0);
    const blender = bundleReport.servers.find((s) => s.id === "blender");
    assert.equal(blender.source, "template");
    assert.equal(blender.status, "error");
    assert.equal(blender.toolCount, null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("measure: HTTP servers support JSON, SSE, and mcp-session-id without leaking secrets", async () => {
  const tmp = makeTmp("nebula-measure-http-");
  const secret = "supersecret-http-header-value-123";
  const server = http.createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const endpoint = req.url;
      const expectedSession = endpoint === "/json" ? "json-session" : "sse-session";
      let msg;
      try {
        msg = JSON.parse(body);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      const send = (obj) => {
        if (endpoint === "/sse") {
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "mcp-session-id": expectedSession,
          });
          res.end(`event: message\ndata: ${JSON.stringify(obj)}\n\n`);
        } else {
          res.writeHead(200, {
            "Content-Type": "application/json",
            "mcp-session-id": expectedSession,
          });
          res.end(JSON.stringify(obj));
        }
      };
      if (msg.method === "notifications/initialized") {
        if (req.headers["mcp-session-id"] !== expectedSession) {
          res.writeHead(400);
          res.end();
          return;
        }
        res.writeHead(202);
        res.end();
        return;
      }
      if (msg.method === "initialize") {
        send({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            protocolVersion: msg.params?.protocolVersion || "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "http-fixture", version: "1.0.0" },
          },
        });
        return;
      }
      if (req.headers["mcp-session-id"] !== expectedSession) {
        res.writeHead(400);
        res.end();
        return;
      }
      if (msg.method === "tools/list") {
        const tools =
          endpoint === "/json"
            ? [{ name: "json_tool", description: "j".repeat(400), inputSchema: { type: "object" } }]
            : [
                { name: "sse_tool_a", description: "a".repeat(800), inputSchema: { type: "object" } },
                { name: "sse_tool_b", description: "b".repeat(100), inputSchema: { type: "object" } },
              ];
        send({ jsonrpc: "2.0", id: msg.id, result: { tools } });
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });

  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({
        mcpServers: {
          "http-json": {
            url: `http://127.0.0.1:${port}/json`,
            headers: { Authorization: `Bearer ${secret}` },
          },
          "http-sse": {
            type: "http",
            url: `http://127.0.0.1:${port}/sse`,
            headers: { Authorization: `Bearer ${secret}` },
          },
        },
      })
    );

    const res = await runCliAsync(["measure", "--config", cfgPath, "--json", "--timeout", "5000"]);
    assert.equal(res.status, 0, res.stderr);
    assert.doesNotMatch(res.stdout + res.stderr, new RegExp(secret));
    const report = JSON.parse(res.stdout);
    assert.equal(report.totalTools, 3);
    const jsonServer = report.servers.find((s) => s.id === "http-json");
    assert.equal(jsonServer.transport, "http");
    assert.equal(jsonServer.status, "ok");
    assert.equal(jsonServer.toolCount, 1);
    assert.equal(jsonServer.tools[0].name, "json_tool");
    const sseServer = report.servers.find((s) => s.id === "http-sse");
    assert.equal(sseServer.transport, "http");
    assert.equal(sseServer.status, "ok");
    assert.equal(sseServer.toolCount, 2);
    assert.deepEqual(
      sseServer.tools.map((t) => t.name),
      ["sse_tool_a", "sse_tool_b"]
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("measure: timeout, spawn errors, and secret redaction", () => {
  const tmp = makeTmp("nebula-measure-errors-");
  try {
    const fixturePath = writeFixture(tmp);
    const secret = "supersecret-nebula-token-123";
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({
        mcpServers: {
          hang: { command: process.execPath, args: [fixturePath, "hang"] },
          missing: { command: "definitely-not-a-real-command-nebula-xyz" },
          leak: {
            command: process.execPath,
            args: [fixturePath, "leak"],
            env: { LEAK_SECRET: secret },
          },
        },
      })
    );

    const started = Date.now();
    const res = runCli("measure", "hang", "missing", "leak", "--config", cfgPath, "--timeout", "1000", "--json");
    const elapsed = Date.now() - started;
    assert.equal(res.status, 0, res.stderr);
    assert.ok(elapsed < 8000, `measure took too long: ${elapsed}ms`);
    assert.doesNotMatch(res.stdout + res.stderr, new RegExp(secret));
    const report = JSON.parse(res.stdout);
    const byId = Object.fromEntries(report.servers.map((s) => [s.id, s]));
    assert.equal(byId.hang.status, "timeout");
    assert.equal(byId.hang.toolCount, null);
    assert.match(byId.hang.error, /timed out after 1000ms/);
    assert.equal(byId.missing.status, "error");
    assert.match(byId.missing.error, /ENOENT/);
    assert.equal(byId.leak.status, "error");
    assert.match(byId.leak.error, /\[redacted\]/);
    assert.doesNotMatch(byId.leak.error, new RegExp(secret));

    const textRes = runCli("measure", "leak", "--config", cfgPath);
    assert.equal(textRes.status, 0);
    assert.doesNotMatch(textRes.stdout + textRes.stderr, new RegExp(secret));
    assert.match(textRes.stdout, /\[redacted\]/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("measure: --budget exit codes, JSON envelope, validation errors, and color env", () => {
  const tmp = makeTmp("nebula-measure-budget-");
  try {
    const fixturePath = writeFixture(tmp);
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({
        mcpServers: { fixture: { command: process.execPath, args: [fixturePath, "normal"] } },
      })
    );

    const over = runCli("measure", "fixture", "--config", cfgPath, "--json", "--budget", "1");
    assert.equal(over.status, 2, over.stderr);
    assert.doesNotMatch(over.stdout, /\x1b\[/);
    const overReport = JSON.parse(over.stdout);
    assert.equal(overReport.budget, 1);
    assert.equal(overReport.overBudget, true);
    assert.ok(overReport.approxTokens > 1);

    const under = runCli("measure", "fixture", "--config", cfgPath, "--json", "--budget", "1000000");
    assert.equal(under.status, 0, under.stderr);
    assert.equal(JSON.parse(under.stdout).overBudget, false);

    const overText = runCli("measure", "fixture", "--config", cfgPath, "--budget", "1");
    assert.equal(overText.status, 2);
    assert.match(overText.stdout, /EXCEEDED by/);
    const underText = runCli("measure", "fixture", "--config", cfgPath, "--budget", "1000000");
    assert.equal(underText.status, 0);
    assert.match(underText.stdout, /Budget: 1,000,000 tokens — OK/);

    const forced = runCli("measure", "fixture", "--config", cfgPath, {
      env: makeEnv({ FORCE_COLOR: "1", NO_COLOR: undefined }),
    });
    assert.equal(forced.status, 0, forced.stderr);
    assert.match(forced.stdout, /\x1b\[/);
    const noColor = runCli("measure", "fixture", "--config", cfgPath, {
      env: makeEnv({ NO_COLOR: "1", FORCE_COLOR: undefined }),
    });
    assert.equal(noColor.status, 0, noColor.stderr);
    assert.doesNotMatch(noColor.stdout, /\x1b\[/);

    for (const args of [
      ["--budget", "0"],
      ["--budget", "abc"],
      ["--budget", "-5"],
      ["--timeout", "500"],
      ["--timeout", "120001"],
      ["--timeout", "abc"],
    ]) {
      const bad = runCli("measure", "fixture", "--config", cfgPath, ...args);
      assert.equal(bad.status, 1, `expected exit 1 for ${args.join(" ")}`);
      assert.equal(bad.stdout, "");
      assert.match(bad.stderr, /Invalid value for --/);
    }

    const missingVal = runCli("measure", "fixture", "--config", cfgPath, "--budget");
    assert.equal(missingVal.status, 1);
    assert.match(missingVal.stderr, /Missing value for --budget/);

    const unknownServer = runCli("measure", "nope", "--config", cfgPath, "--json");
    assert.equal(unknownServer.status, 1);
    assert.equal(unknownServer.stdout, "");
    assert.match(unknownServer.stderr, /Unknown server\(s\): nope/);

    const unknownBundle = runCli("measure", "--bundle", "nope", "--config", cfgPath);
    assert.equal(unknownBundle.status, 1);
    assert.match(unknownBundle.stderr, /Unknown bundle "nope"/);

    const missingCfg = runCli("measure", "fixture", "--config", path.join(tmp, "missing.json"));
    assert.equal(missingCfg.status, 1);
    assert.match(missingCfg.stderr, /Config not found:/);

    const brokenCfg = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenCfg, "{ broken json");
    const broken = runCli("measure", "fixture", "--config", brokenCfg);
    assert.equal(broken.status, 1);
    assert.match(broken.stderr, /Invalid JSON/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
