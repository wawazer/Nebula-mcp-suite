import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "cli.js");

const runCli = (...args) =>
  spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });

test("catalog, bundles, and mcp_config.example.json stay in sync", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "catalog.json"), "utf8"));
  const bundles = JSON.parse(fs.readFileSync(path.join(ROOT, "bundles.json"), "utf8"));
  const example = JSON.parse(fs.readFileSync(path.join(ROOT, "mcp_config.example.json"), "utf8"));

  const catalogIds = new Set(catalog.servers.map((s) => s.id));
  const exampleIds = new Set(Object.keys(example.mcpServers));
  assert.deepEqual([...catalogIds].sort(), [...exampleIds].sort());

  for (const s of catalog.servers) {
    assert.ok(catalog.categories[s.category], `Unknown category ${s.category} on ${s.id}`);
  }
  for (const [name, b] of Object.entries(bundles.bundles)) {
    assert.ok(b.servers.length > 0, `Empty bundle ${name}`);
    for (const id of b.servers) {
      assert.ok(catalogIds.has(id), `Bundle ${name} references unknown server ${id}`);
    }
  }
});

test("list, search, bundles, skills, version, and doctor succeed", () => {
  const listRes = runCli("list");
  assert.equal(listRes.status, 0);
  assert.match(listRes.stdout, /Total: 39 servers/);

  const searchRes = runCli("search", "figma");
  assert.equal(searchRes.status, 0);
  assert.match(searchRes.stdout, /cursor-talk-to-figma/);

  const searchAnim = runCli("search", "motion-graphics");
  assert.equal(searchAnim.status, 0);
  assert.match(searchAnim.stdout, /ffmpeg-studio/);

  const bundlesRes = runCli("bundles");
  assert.equal(bundlesRes.status, 0);
  assert.match(bundlesRes.stdout, /core-dev/);
  assert.match(bundlesRes.stdout, /motion-video/);

  const skillsRes = runCli("skills");
  assert.equal(skillsRes.status, 0);
  assert.match(skillsRes.stdout, /nebula-motion/);
  assert.match(skillsRes.stdout, /nebula-image-first-ui/);
  assert.match(skillsRes.stdout, /without opening After Effects or CapCut/);

  const versionRes = runCli("version");
  assert.equal(versionRes.status, 0);
  assert.match(versionRes.stdout, /Nebula MCP Suite v1\.0\.0/);

  const versionFlag = runCli("--version");
  assert.equal(versionFlag.status, 0);
  assert.match(versionFlag.stdout, /Nebula MCP Suite v1\.0\.0/);

  const docRes = runCli("doctor");
  assert.equal(docRes.status, 0);
  assert.match(docRes.stdout, /Nebula MCP Suite v1\.0\.0/);
  assert.match(docRes.stdout, /Catalog servers: 39/);
  assert.match(docRes.stdout, /Curated bundles: 7/);
  assert.match(docRes.stdout, /Bundled skills:\s+2/);
});

test("install supports dry-run, merge without clobbering existing secrets, backup, and corrupt JSON guard", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");

    const dry = runCli("install", "--bundle", "3d-creative", "--dry-run", "--config", cfgPath);
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, /Placeholders to fill/);
    assert.equal(fs.existsSync(cfgPath), false);

    const first = runCli("install", "--bundle", "3d-creative", "--config", cfgPath);
    assert.equal(first.status, 0);
    const written = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.deepEqual(Object.keys(written.mcpServers).sort(), ["3dsmax", "blender", "threejs"]);

    // Existing custom entry must survive subsequent installs without --force
    written.mcpServers.blender.env = { CUSTOM_KEEP: "yes" };
    fs.writeFileSync(cfgPath, JSON.stringify(written, null, 2));

    const second = runCli("install", "blender", "context7", "--config", cfgPath);
    assert.equal(second.status, 0);
    assert.match(second.stdout, /Skipped existing \(1/);
    assert.equal(fs.existsSync(`${cfgPath}.bak`), true);
    const merged = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.equal(merged.mcpServers.blender.env.CUSTOM_KEEP, "yes");
    assert.ok(merged.mcpServers.context7);

    // Unknown server fails cleanly
    const badName = runCli("install", "does-not-exist", "--config", cfgPath);
    assert.notEqual(badName.status, 0);

    // Invalid JSON target is never overwritten
    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ invalid json");
    const brokenRes = runCli("install", "context7", "--config", brokenPath);
    assert.notEqual(brokenRes.status, 0);
    assert.equal(fs.readFileSync(brokenPath, "utf8"), "{ invalid json");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("install-skill supports dry-run, copy, skip-existing, force, and invalid name guard", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-skill-test-"));
  try {
    const dry = runCli("install-skill", "nebula-motion", "--dry-run", "--skills-dir", tmp);
    assert.equal(dry.status, 0);
    assert.equal(fs.existsSync(path.join(tmp, "nebula-motion")), false);

    const first = runCli("install-skill", "nebula-motion", "--skills-dir", tmp);
    assert.equal(first.status, 0);
    const skillMd = path.join(tmp, "nebula-motion", "SKILL.md");
    assert.equal(fs.existsSync(skillMd), true);

    fs.writeFileSync(skillMd, "custom-edit");
    const second = runCli("install-skill", "nebula-motion", "--skills-dir", tmp);
    assert.equal(second.status, 0);
    assert.match(second.stdout, /Skipped existing \(1/);
    assert.equal(fs.readFileSync(skillMd, "utf8"), "custom-edit");

    const forced = runCli("install-skill", "nebula-motion", "--force", "--skills-dir", tmp);
    assert.equal(forced.status, 0);
    assert.match(fs.readFileSync(skillMd, "utf8"), /name: nebula-motion/);

    const uiRes = runCli("install-skill", "nebula-image-first-ui", "--skills-dir", tmp);
    assert.equal(uiRes.status, 0);
    assert.equal(fs.existsSync(path.join(tmp, "nebula-image-first-ui", "SKILL.md")), true);

    const traversal = runCli("install-skill", "../evil", "--skills-dir", tmp);
    assert.notEqual(traversal.status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate checks repo data and target config status", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-validate-test-"));
  try {
    const missingCfg = path.join(tmp, "not-created.json");
    const okRes = runCli("validate", "--config", missingCfg);
    assert.equal(okRes.status, 0);
    assert.match(okRes.stdout, /PASS  Version sync/);
    assert.match(okRes.stdout, /PASS  Catalog: 39 servers/);
    assert.match(okRes.stdout, /PASS  Example config: 39 entries/);
    assert.match(okRes.stdout, /PASS  Bundles: 7 bundles/);
    assert.match(okRes.stdout, /SKIP  Target config not found/);
    assert.match(okRes.stdout, /Validation passed/);

    const brokenCfg = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenCfg, "{ broken");
    const badRes = runCli("validate", "--config", brokenCfg);
    assert.notEqual(badRes.status, 0);
    assert.match(badRes.stdout, /FAIL  Target config/);
    assert.match(badRes.stdout, /Validation failed/);

    const validCfg = path.join(tmp, "valid.json");
    const installRes = runCli("install", "context7", "--config", validCfg);
    assert.equal(installRes.status, 0);
    const goodRes = runCli("validate", "--config", validCfg);
    assert.equal(goodRes.status, 0);
    assert.match(goodRes.stdout, /PASS  Target config:/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("status reports missing config, placeholders, readiness, custom entries, and bundle coverage", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-status-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const missing = runCli("status", "--config", cfgPath);
    assert.equal(missing.status, 0);
    assert.match(missing.stdout, /Status: not created yet/);

    const installed = runCli("install", "figma", "playwright", "--config", cfgPath);
    assert.equal(installed.status, 0);
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.mcpServers["my-custom"] = { command: "node", args: ["custom.js"] };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    const res = runCli("status", "--config", cfgPath);
    assert.equal(res.status, 0);
    assert.match(res.stdout, /Installed servers: 3 \/ 39 catalog servers/);
    assert.match(res.stdout, /playwright\s+ready/);
    assert.match(res.stdout, /figma\s+needs values: .*<YOUR_FIGMA_API_KEY>/);
    assert.match(res.stdout, /my-custom\s+custom \(not in catalog\)/);
    assert.match(res.stdout, /1 ready, 1 needing values, 1 custom/);
    assert.match(res.stdout, /Placeholders to replace \(1\)/);
    assert.match(res.stdout, /design-ui 2\/5/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("uninstall removes servers with backup, dry-run, bundle support, and guards", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-uninstall-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const missingRes = runCli("uninstall", "blender", "--config", cfgPath);
    assert.equal(missingRes.status, 0);
    assert.match(missingRes.stdout, /Config not found/);

    const installed = runCli("install", "--bundle", "3d-creative", "--config", cfgPath);
    assert.equal(installed.status, 0);

    const dry = runCli("uninstall", "blender", "--dry-run", "--config", cfgPath);
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, /Would remove \(1\): blender/);
    assert.ok(JSON.parse(fs.readFileSync(cfgPath, "utf8")).mcpServers.blender);

    const removed = runCli("uninstall", "blender", "figma", "--config", cfgPath);
    assert.equal(removed.status, 0);
    assert.match(removed.stdout, /Removed \(1\): blender/);
    assert.match(removed.stdout, /Not installed \(1\): figma/);
    assert.equal(fs.existsSync(`${cfgPath}.bak`), true);
    const afterOne = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.deepEqual(Object.keys(afterOne.mcpServers).sort(), ["3dsmax", "threejs"]);

    const removedBundle = runCli("uninstall", "--bundle", "3d-creative", "--config", cfgPath);
    assert.equal(removedBundle.status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(cfgPath, "utf8")).mcpServers, {});

    const noArgs = runCli("uninstall", "--config", cfgPath);
    assert.notEqual(noArgs.status, 0);
    const unknown = runCli("uninstall", "does-not-exist", "--config", cfgPath);
    assert.notEqual(unknown.status, 0);
    const badBundle = runCli("uninstall", "--bundle", "nope", "--config", cfgPath);
    assert.notEqual(badBundle.status, 0);

    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ invalid");
    const broken = runCli("uninstall", "blender", "--config", brokenPath);
    assert.notEqual(broken.status, 0);
    assert.equal(fs.readFileSync(brokenPath, "utf8"), "{ invalid");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("export generates Claude/Cursor, VS Code, and Codex configs and supports --out", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-export-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const installRes = runCli("install", "figma", "context7", "git", "--config", cfgPath);
    assert.equal(installRes.status, 0);

    const claude = runCli("export", "--client", "claude", "--config", cfgPath);
    assert.equal(claude.status, 0);
    const claudeCfg = JSON.parse(claude.stdout);
    assert.deepEqual(Object.keys(claudeCfg.mcpServers).sort(), ["context7", "figma", "git"]);

    const cursor = runCli("export", "--client", "cursor", "--config", cfgPath);
    assert.equal(cursor.status, 0);
    assert.deepEqual(Object.keys(JSON.parse(cursor.stdout).mcpServers).sort(), ["context7", "figma", "git"]);

    const vscode = runCli("export", "--client", "vscode", "--config", cfgPath);
    assert.equal(vscode.status, 0);
    const vscodeCfg = JSON.parse(vscode.stdout);
    assert.ok(vscodeCfg.servers);
    assert.equal(vscodeCfg.servers.context7.type, "http");
    assert.equal(vscodeCfg.servers.figma.type, "stdio");
    assert.equal(vscodeCfg.servers.figma.env.FIGMA_API_KEY, "<YOUR_FIGMA_API_KEY>");

    const codex = runCli("export", "--client", "codex", "--config", cfgPath);
    assert.equal(codex.status, 0);
    assert.match(codex.stdout, /\[mcp_servers\.context7\]/);
    assert.match(codex.stdout, /url = "https:\/\/mcp\.context7\.com\/mcp"/);
    assert.match(codex.stdout, /\[mcp_servers\.figma\]/);
    assert.match(codex.stdout, /env = \{ FIGMA_API_KEY = "<YOUR_FIGMA_API_KEY>" \}/);
    assert.match(codex.stdout, /env = \{ MCP_TRANSPORT_TYPE = "stdio" \}/);

    const outPath = path.join(tmp, "out", "vscode-mcp.json");
    const written = runCli("export", "--client", "vscode", "--config", cfgPath, "--out", outPath);
    assert.equal(written.status, 0);
    assert.match(written.stdout, /Exported vscode config \(3 server\(s\)\)/);
    assert.equal(JSON.parse(fs.readFileSync(outPath, "utf8")).servers.context7.type, "http");

    const noClient = runCli("export", "--config", cfgPath);
    assert.notEqual(noClient.status, 0);
    const badClient = runCli("export", "--client", "nope", "--config", cfgPath);
    assert.notEqual(badClient.status, 0);
    const noConfig = runCli("export", "--client", "claude", "--config", path.join(tmp, "missing.json"));
    assert.notEqual(noConfig.status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
