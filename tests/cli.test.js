import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "cli.js");

const runCli = (...args) => {
  let opts = {};
  if (args.length > 0 && typeof args[args.length - 1] === "object") opts = args.pop();
  return spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", ...opts });
};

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
  assert.match(listRes.stdout, /Total: 45 servers/);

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
  assert.match(skillsRes.stdout, /nebula-security-audit/);
  assert.match(skillsRes.stdout, /without opening After Effects or CapCut/);
  assert.match(skillsRes.stdout, /secret scan/);

  const versionRes = runCli("version");
  assert.equal(versionRes.status, 0);
  assert.match(versionRes.stdout, /Nebula MCP Suite v1\.3\.0/);

  const versionFlag = runCli("--version");
  assert.equal(versionFlag.status, 0);
  assert.match(versionFlag.stdout, /Nebula MCP Suite v1\.3\.0/);

  const docRes = runCli("doctor");
  assert.equal(docRes.status, 0);
  assert.match(docRes.stdout, /Nebula MCP Suite v1\.3\.0/);
  assert.match(docRes.stdout, /Catalog servers: 45/);
  assert.match(docRes.stdout, /Curated bundles: 8/);
  assert.match(docRes.stdout, /Bundled skills:\s+3/);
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
    assert.match(okRes.stdout, /PASS  Catalog: 45 servers/);
    assert.match(okRes.stdout, /PASS  Example config: 45 entries/);
    assert.match(okRes.stdout, /PASS  Bundles: 8 bundles/);
    assert.match(okRes.stdout, /PASS  Documentation: README\/CATALOG sync/);
    assert.match(okRes.stdout, /PASS  Skills: 3 skills/);
    assert.match(okRes.stdout, /SKIP  Target config: not found/);
    assert.match(okRes.stdout, /Summary: 6 pass, 0 fail, 1 skip, 0 warning/);
    assert.match(okRes.stdout, /Validation passed/);

    const brokenCfg = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenCfg, "{ broken");
    const badRes = runCli("validate", "--config", brokenCfg);
    assert.notEqual(badRes.status, 0);
    assert.match(badRes.stdout, /FAIL  Target config/);
    assert.match(badRes.stdout, /Summary: 6 pass, 1 fail, 0 skip, 0 warning/);
    assert.match(badRes.stdout, /Validation failed/);

    const validCfg = path.join(tmp, "valid.json");
    const installRes = runCli("install", "context7", "--config", validCfg);
    assert.equal(installRes.status, 0);
    const goodRes = runCli("validate", "--config", validCfg);
    assert.equal(goodRes.status, 0);
    assert.match(goodRes.stdout, /PASS  Target config:/);
    assert.match(goodRes.stdout, /Summary: 7 pass, 0 fail, 0 skip, 0 warning/);

    // --repo-only skips the target config even when it is broken or explicitly passed
    const repoOnly = runCli("validate", "--repo-only", "--config", brokenCfg);
    assert.equal(repoOnly.status, 0);
    assert.match(repoOnly.stdout, /SKIP  Target config: skipped \(--repo-only\)/);
    assert.match(repoOnly.stdout, /Summary: 6 pass, 0 fail, 1 skip, 0 warning/);
    assert.match(repoOnly.stdout, /Validation passed/);

    // Without --config, a broken default/local config is only a warning (exit 0)
    const defaultBroken = runCli("validate", { env: { ...process.env, NEBULA_MCP_CONFIG: brokenCfg } });
    assert.equal(defaultBroken.status, 0);
    assert.match(defaultBroken.stdout, /WARN  Target config: invalid JSON/);
    assert.match(defaultBroken.stdout, /use --config <path> to validate strictly/);
    assert.match(defaultBroken.stdout, /Summary: 6 pass, 0 fail, 0 skip, 1 warning/);
    assert.match(defaultBroken.stdout, /Validation passed/);

    // Explicit --config still wins over env and is strict
    const envValidExplicitBroken = runCli("validate", "--config", brokenCfg, {
      env: { ...process.env, NEBULA_MCP_CONFIG: validCfg },
    });
    assert.notEqual(envValidExplicitBroken.status, 0);
    assert.match(envValidExplicitBroken.stdout, /FAIL  Target config/);

    // Default path valid => PASS
    const defaultValid = runCli("validate", { env: { ...process.env, NEBULA_MCP_CONFIG: validCfg } });
    assert.equal(defaultValid.status, 0);
    assert.match(defaultValid.stdout, /PASS  Target config:/);
    assert.match(defaultValid.stdout, /Summary: 7 pass, 0 fail, 0 skip, 0 warning/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate fails when documentation or skills drift out of sync and npm validate script exists", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.scripts.validate, "node bin/cli.js validate --repo-only");
  assert.equal(pkg.scripts.test, "node --test");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-docs-test-"));
  try {
    const copyRepo = () => {
      const dest = fs.mkdtempSync(path.join(tmp, "repo-"));
      fs.mkdirSync(path.join(dest, "bin"), { recursive: true });
      fs.copyFileSync(path.join(ROOT, "bin", "cli.js"), path.join(dest, "bin", "cli.js"));
      for (const file of [
        "package.json",
        "catalog.json",
        "bundles.json",
        "mcp_config.example.json",
        "README.md",
        "README.en.md",
        "CATALOG.md",
      ]) {
        fs.copyFileSync(path.join(ROOT, file), path.join(dest, file));
      }
      fs.cpSync(path.join(ROOT, "skills"), path.join(dest, "skills"), { recursive: true });
      return dest;
    };
    const runCopied = (repo, ...args) =>
      spawnSync(process.execPath, [path.join(repo, "bin", "cli.js"), ...args], { encoding: "utf8" });

    const clean = copyRepo();
    const cleanRes = runCopied(clean, "validate", "--repo-only");
    assert.equal(cleanRes.status, 0, cleanRes.stdout + cleanRes.stderr);
    assert.match(cleanRes.stdout, /PASS  Documentation:/);
    assert.match(cleanRes.stdout, /PASS  Skills:/);

    // README headline count drift
    const readmeRepo = copyRepo();
    const readmePath = path.join(readmeRepo, "README.md");
    fs.writeFileSync(
      readmePath,
      fs.readFileSync(readmePath, "utf8").replace(
        "**45 MCP server terkurasi, 8 bundle terarah",
        "**44 MCP server terkurasi, 8 bundle terarah"
      )
    );
    const readmeRes = runCopied(readmeRepo, "validate", "--repo-only");
    assert.notEqual(readmeRes.status, 0);
    assert.match(readmeRes.stdout, /FAIL  Documentation: README\.md: headline says 44 servers, catalog has 45/);

    // CATALOG missing server id
    const catRepo = copyRepo();
    const catPath = path.join(catRepo, "CATALOG.md");
    const catText = fs.readFileSync(catPath, "utf8");
    const filteredCat = catText
      .split("\n")
      .filter((line) => !line.startsWith("| `tavily` |"))
      .join("\n");
    fs.writeFileSync(catPath, filteredCat);
    const catRes = runCopied(catRepo, "validate", "--repo-only");
    assert.notEqual(catRes.status, 0);
    assert.match(catRes.stdout, /FAIL  Documentation: CATALOG\.md: missing server "tavily"/);

    // Bundle row server count drift in README.en.md
    const bundleRepo = copyRepo();
    const enPath = path.join(bundleRepo, "README.en.md");
    fs.writeFileSync(
      enPath,
      fs.readFileSync(enPath, "utf8").replace("| `docs-knowledge` | 5 |", "| `docs-knowledge` | 4 |")
    );
    const bundleRes = runCopied(bundleRepo, "validate", "--repo-only");
    assert.notEqual(bundleRes.status, 0);
    assert.match(
      bundleRes.stdout,
      /FAIL  Documentation: README\.en\.md: bundle docs-knowledge says 4 servers, bundles\.json has 5/
    );

    // Skill frontmatter name must match folder name
    const skillRepo = copyRepo();
    const skillPath = path.join(skillRepo, "skills", "nebula-motion", "SKILL.md");
    fs.writeFileSync(
      skillPath,
      fs.readFileSync(skillPath, "utf8").replace("name: nebula-motion", "name: wrong-name")
    );
    const skillRes = runCopied(skillRepo, "validate", "--repo-only");
    assert.notEqual(skillRes.status, 0);
    assert.match(
      skillRes.stdout,
      /FAIL  Skills: nebula-motion: frontmatter name "wrong-name" != folder name "nebula-motion"/
    );

    // Skill frontmatter must include a description
    const descRepo = copyRepo();
    const descPath = path.join(descRepo, "skills", "nebula-image-first-ui", "SKILL.md");
    const descText = fs
      .readFileSync(descPath, "utf8")
      .replace(/description: >-[\s\S]*?\n---/, "---");
    fs.writeFileSync(descPath, descText);
    const descRes = runCopied(descRepo, "validate", "--repo-only");
    assert.notEqual(descRes.status, 0);
    assert.match(descRes.stdout, /FAIL  Skills: nebula-image-first-ui: frontmatter "description" is missing/);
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
    assert.match(res.stdout, /Installed servers: 3 \/ 45 catalog servers/);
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

test("export --all/--out-dir writes per-client files, stays inside out-dir, and supports VS Code --inputs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-export-all-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const installed = runCli("install", "figma", "context7", "manim", "--config", cfgPath);
    assert.equal(installed.status, 0);

    // --all --out-dir writes one documented file per client
    const outDir = path.join(tmp, "all-out");
    const all = runCli("export", "--all", "--out-dir", outDir, "--config", cfgPath);
    assert.equal(all.status, 0);
    for (const file of ["claude.json", "cursor.json", "vscode.json", "codex.toml"]) {
      assert.equal(fs.existsSync(path.join(outDir, file)), true, `${file} should exist`);
    }
    assert.match(all.stdout, /Exported claude config \(3 server\(s\)\)/);
    assert.match(all.stdout, /Exported codex config \(3 server\(s\)\)/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(outDir, "claude.json"), "utf8")).mcpServers.figma.type, undefined);
    assert.equal(JSON.parse(fs.readFileSync(path.join(outDir, "vscode.json"), "utf8")).servers.figma.type, "stdio");
    assert.match(fs.readFileSync(path.join(outDir, "codex.toml"), "utf8"), /\[mcp_servers\.figma\]/);

    // --out-dir without --client implies --all
    const impliedDir = path.join(tmp, "implied-out");
    const implied = runCli("export", "--out-dir", impliedDir, "--config", cfgPath);
    assert.equal(implied.status, 0);
    assert.equal(fs.existsSync(path.join(impliedDir, "codex.toml")), true);
    assert.equal(fs.existsSync(path.join(impliedDir, "vscode.json")), true);

    // Single client into --out-dir uses its documented filename only
    const singleDir = path.join(tmp, "single-out");
    const single = runCli("export", "--client", "cursor", "--out-dir", singleDir, "--config", cfgPath);
    assert.equal(single.status, 0);
    assert.equal(fs.existsSync(path.join(singleDir, "cursor.json")), true);
    assert.equal(fs.existsSync(path.join(singleDir, "claude.json")), false);

    // --json in multi mode returns a parseable list of envelopes with clean stdout
    const jsonDir = path.join(tmp, "json-out");
    const jsonRes = runCli("export", "--all", "--out-dir", jsonDir, "--json", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.equal(jsonRes.status, 0);
    assert.equal(jsonRes.stdout.includes("\x1b["), false);
    const list = JSON.parse(jsonRes.stdout);
    assert.ok(Array.isArray(list));
    assert.deepEqual(list.map((r) => r.client), ["claude", "cursor", "vscode", "codex"]);
    for (const row of list) {
      assert.ok(row.out.startsWith(jsonDir + path.sep));
      assert.equal(row.servers, 3);
      assert.equal(fs.existsSync(row.out), true);
      assert.ok(row.content.length > 0);
    }

    // Invalid flag combinations are rejected
    assert.notEqual(runCli("export", "--all", "--config", cfgPath).status, 0);
    assert.notEqual(runCli("export", "--all", "--client", "claude", "--out-dir", outDir, "--config", cfgPath).status, 0);
    assert.notEqual(
      runCli("export", "--client", "claude", "--out", path.join(tmp, "x.json"), "--out-dir", outDir, "--config", cfgPath).status,
      0
    );
    assert.notEqual(runCli("export", "--client", "claude", "--inputs", "--config", cfgPath).status, 0);

    // Refuses to overwrite a symlink pointing outside the output directory
    const outside = path.join(tmp, "outside.json");
    fs.writeFileSync(outside, "ORIGINAL", "utf8");
    const symlinkDir = path.join(tmp, "symlink-out");
    fs.mkdirSync(symlinkDir, { recursive: true });
    fs.symlinkSync(outside, path.join(symlinkDir, "claude.json"));
    const symlinkRes = runCli("export", "--all", "--out-dir", symlinkDir, "--config", cfgPath);
    assert.notEqual(symlinkRes.status, 0);
    assert.match(symlinkRes.stderr, /Refusing to overwrite symlink/);
    assert.equal(fs.readFileSync(outside, "utf8"), "ORIGINAL");

    // VS Code --inputs converts only sensitive placeholders into ${input:...} with promptString inputs
    const vscodeInputs = runCli("export", "--client", "vscode", "--inputs", "--config", cfgPath);
    assert.equal(vscodeInputs.status, 0);
    const parsed = JSON.parse(vscodeInputs.stdout);
    assert.equal(parsed.servers.figma.env.FIGMA_API_KEY, "${input:your-figma-api-key}");
    assert.ok(
      parsed.inputs.some(
        (i) => i.type === "promptString" && i.id === "your-figma-api-key" && i.password === true
      )
    );
    assert.equal(parsed.servers.manim.env.MANIM_EXECUTABLE, "<PATH_TO_MANIM_EXECUTABLE>");
    assert.equal(parsed.inputs.length, 1);

    const noInputs = JSON.parse(runCli("export", "--client", "vscode", "--config", cfgPath).stdout);
    assert.equal(noInputs.inputs, undefined);
    assert.equal(noInputs.servers.figma.env.FIGMA_API_KEY, "<YOUR_FIGMA_API_KEY>");

    // In multi mode, --inputs applies to the VS Code output only
    const inputsAllDir = path.join(tmp, "inputs-all-out");
    const allInputs = runCli("export", "--all", "--inputs", "--out-dir", inputsAllDir, "--config", cfgPath);
    assert.equal(allInputs.status, 0);
    assert.ok(Array.isArray(JSON.parse(fs.readFileSync(path.join(inputsAllDir, "vscode.json"), "utf8")).inputs));
    assert.equal(
      JSON.parse(fs.readFileSync(path.join(inputsAllDir, "claude.json"), "utf8")).mcpServers.figma.env.FIGMA_API_KEY,
      "<YOUR_FIGMA_API_KEY>"
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("init --yes runs non-interactive bundle installs with dry-run, safe-merge, and guards", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-init-yes-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");

    const noBundle = runCli("init", "--yes", "--config", cfgPath);
    assert.notEqual(noBundle.status, 0);
    assert.match(noBundle.stderr, /--yes requires --bundle/);
    assert.equal(fs.existsSync(cfgPath), false);

    const badBundle = runCli("init", "--yes", "--bundle", "nope", "--config", cfgPath);
    assert.notEqual(badBundle.status, 0);
    assert.match(badBundle.stderr, /Unknown bundle "nope"/);
    assert.equal(fs.existsSync(cfgPath), false);

    const dry = runCli("init", "--yes", "--bundle", "3d-creative", "--dry-run", "--config", cfgPath);
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, /Servers to add \(3\): blender, 3dsmax, threejs/);
    assert.match(dry.stdout, /Placeholders to fill: <PATH_TO_MCP_SERVERS>/);
    assert.match(dry.stdout, /\[dry-run\] No files were modified/);
    assert.equal(fs.existsSync(cfgPath), false);

    const first = runCli("init", "--yes", "--bundle", "3d-creative", "--config", cfgPath);
    assert.equal(first.status, 0);
    assert.match(first.stdout, /Added\/updated \(3\): blender, 3dsmax, threejs/);
    const written = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.deepEqual(Object.keys(written.mcpServers).sort(), ["3dsmax", "blender", "threejs"]);

    // Existing customized entry must survive a repeated non-interactive init
    written.mcpServers.blender = { command: "custom-python", env: { CUSTOM_KEEP: "yes" } };
    fs.writeFileSync(cfgPath, JSON.stringify(written, null, 2));

    const second = runCli("init", "--yes", "--bundle", "3d-creative", "--config", cfgPath);
    assert.equal(second.status, 0);
    assert.match(second.stdout, /Servers skipped — already installed \(3\)/);
    assert.match(second.stdout, /Skipped existing \(3/);
    const after = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.deepEqual(after.mcpServers.blender, { command: "custom-python", env: { CUSTOM_KEEP: "yes" } });

    // Invalid target JSON is rejected without overwriting
    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ invalid");
    const broken = runCli("init", "--yes", "--bundle", "core-dev", "--config", brokenPath);
    assert.notEqual(broken.status, 0);
    assert.equal(fs.readFileSync(brokenPath, "utf8"), "{ invalid");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("init interactive supports bundle/skills, category picker, cancel, invalid retry, and EOF fallback", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-init-interactive-test-"));
  try {
    // Bundle mode + install both bundled skills
    const cfg1 = path.join(tmp, "bundle.json");
    const skillsDir = path.join(tmp, "skills");
    const res1 = runCli("init", "--config", cfg1, "--skills-dir", skillsDir, {
      input: "1\n1\ny\ny\n",
      timeout: 10000,
    });
    assert.equal(res1.status, 0);
    assert.match(res1.stdout, /Selected bundle: core-dev/);
    assert.match(res1.stdout, /Servers to add \(7\): git, github, filesystem, context7, fetch, memory, sequential-thinking/);
    assert.match(res1.stdout, /Skills to install \(3\): nebula-image-first-ui, nebula-motion, nebula-security-audit/);
    assert.match(res1.stdout, /Installed \(3\): nebula-image-first-ui, nebula-motion, nebula-security-audit/);
    const cfg1Data = JSON.parse(fs.readFileSync(cfg1, "utf8"));
    assert.equal(Object.keys(cfg1Data.mcpServers).length, 7);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-motion", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-image-first-ui", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-security-audit", "SKILL.md")), true);

    // Category picker by number, multi-select numbers, confirm
    const cfg2 = path.join(tmp, "category.json");
    const res2 = runCli("init", "--config", cfg2, { input: "2\n1\n1,3\nn\nn\ny\n", timeout: 10000 });
    assert.equal(res2.status, 0);
    assert.match(res2.stdout, /Servers to add \(2\): 21st, cursor-talk-to-figma/);
    const cfg2Data = JSON.parse(fs.readFileSync(cfg2, "utf8"));
    assert.deepEqual(Object.keys(cfg2Data.mcpServers).sort(), ["21st", "cursor-talk-to-figma"]);

    // Invalid mode input is retried, then default bundle selected via empty answer
    const cfg3 = path.join(tmp, "retry.json");
    const res3 = runCli("init", "--config", cfg3, { input: "9\n\n1\nn\ny\n", timeout: 10000 });
    assert.equal(res3.status, 0);
    assert.match(res3.stdout, /Enter 1, 2, or q/);
    assert.equal(Object.keys(JSON.parse(fs.readFileSync(cfg3, "utf8")).mcpServers).length, 7);

    // Declining confirmation writes nothing
    const cfg4 = path.join(tmp, "cancel.json");
    const res4 = runCli("init", "--config", cfg4, { input: "1\n3\nn\nn\n", timeout: 10000 });
    assert.equal(res4.status, 0);
    assert.match(res4.stdout, /Cancelled\. No changes made\./);
    assert.equal(fs.existsSync(cfg4), false);

    // Explicit q cancels immediately
    const cfg5 = path.join(tmp, "q.json");
    const res5 = runCli("init", "--config", cfg5, { input: "q\n", timeout: 10000 });
    assert.equal(res5.status, 0);
    assert.match(res5.stdout, /Cancelled\. No changes made\./);
    assert.equal(fs.existsSync(cfg5), false);

    // Empty/closed non-TTY stdin must fall back safely instead of hanging
    const cfg6 = path.join(tmp, "eof.json");
    const res6 = runCli("init", "--config", cfg6, { input: "", timeout: 10000 });
    assert.equal(res6.status, 0);
    assert.match(res6.stdout, /Cancelled\. No changes made\./);
    assert.equal(fs.existsSync(cfg6), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("--json emits machine-readable JSON for list, search, bundles, skills, and doctor", () => {
  const listRes = runCli("list", "--json");
  assert.equal(listRes.status, 0);
  const all = JSON.parse(listRes.stdout);
  assert.equal(all.length, 45);
  assert.ok(all.every((s) => s.id && s.category && Array.isArray(s.tags)));

  const filtered = JSON.parse(runCli("list", "--category", "design-ui", "--json").stdout);
  assert.equal(filtered.length, 5);
  assert.ok(filtered.every((s) => s.category === "design-ui"));
  const badCategory = runCli("list", "--category", "nope", "--json");
  assert.notEqual(badCategory.status, 0);
  assert.equal(badCategory.stdout, "");

  const searchRes = runCli("search", "figma", "--json");
  assert.equal(searchRes.status, 0);
  const hits = JSON.parse(searchRes.stdout);
  assert.ok(hits.some((s) => s.id === "cursor-talk-to-figma"));
  assert.deepEqual(JSON.parse(runCli("search", "zzzz-no-match", "--json").stdout), []);
  assert.notEqual(runCli("search", "--json").status, 0);

  const bundlesRes = runCli("bundles", "--json");
  assert.equal(bundlesRes.status, 0);
  const bundles = JSON.parse(bundlesRes.stdout);
  assert.equal(Object.keys(bundles).length, 8);
  assert.deepEqual(bundles["3d-creative"].servers, ["blender", "3dsmax", "threejs"]);
  assert.deepEqual(bundles["docs-knowledge"].servers, ["notion", "markitdown", "fetch", "memory", "context7"]);

  const skillsRes = runCli("skills", "--json");
  assert.equal(skillsRes.status, 0);
  const skills = JSON.parse(skillsRes.stdout);
  assert.deepEqual(skills.map((s) => s.name).sort(), ["nebula-image-first-ui", "nebula-motion", "nebula-security-audit"]);
  assert.ok(skills.every((s) => typeof s.description === "string" && s.description.length > 0));

  const docRes = runCli("doctor", "--json");
  assert.equal(docRes.status, 0);
  const doc = JSON.parse(docRes.stdout);
  assert.equal(doc.product, "Nebula MCP Suite");
  assert.equal(doc.version, "1.3.0");
  assert.equal(doc.catalogServers, 45);
  assert.equal(doc.curatedBundles, 8);
  assert.equal(doc.bundledSkills, 3);
  assert.equal(typeof doc.configPath, "string");
  assert.equal(typeof doc.configExists, "boolean");
  assert.ok("node" in doc.tools && typeof doc.tools.node === "string");
});

test("--json works for status, validate, and export with clean stdout", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-json-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");

    const missingStatus = runCli("status", "--json", "--config", cfgPath);
    assert.equal(missingStatus.status, 0);
    const missing = JSON.parse(missingStatus.stdout);
    assert.equal(missing.exists, false);
    assert.equal(missing.configPath, cfgPath);
    assert.deepEqual(missing.installed, []);
    assert.equal(missing.summary.catalog, 45);
    assert.equal(missing.bundles["core-dev"].total, 7);

    const installed = runCli("install", "figma", "playwright", "--config", cfgPath);
    assert.equal(installed.status, 0);
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.mcpServers["my-custom"] = { command: "node", args: ["custom.js"] };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    const statusRes = runCli("status", "--json", "--config", cfgPath);
    assert.equal(statusRes.status, 0);
    const status = JSON.parse(statusRes.stdout);
    assert.equal(status.exists, true);
    assert.deepEqual(status.summary, { ready: 1, needsValues: 1, custom: 1, installed: 3, catalog: 45 });
    assert.deepEqual(status.installed.map((i) => [i.id, i.status]), [
      ["figma", "needs-values"],
      ["my-custom", "custom"],
      ["playwright", "ready"],
    ]);
    assert.deepEqual(status.placeholders, ["<YOUR_FIGMA_API_KEY>"]);
    assert.deepEqual(status.bundles["design-ui"], { installed: 2, total: 5 });

    const brokenCfg = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenCfg, "{ broken");
    const brokenStatus = runCli("status", "--json", "--config", brokenCfg);
    assert.notEqual(brokenStatus.status, 0);
    assert.equal(brokenStatus.stdout, "");
    assert.match(brokenStatus.stderr, /Invalid JSON/);

    // validate --json ok + checks
    const validateOk = runCli("validate", "--json", "--config", cfgPath);
    assert.equal(validateOk.status, 0);
    const vOk = JSON.parse(validateOk.stdout);
    assert.equal(vOk.ok, true);
    assert.equal(vOk.summary.pass, 7);
    assert.equal(vOk.summary.fail, 0);
    assert.ok(vOk.checks.some((c) => c.name === "Documentation" && c.status === "pass"));
    assert.ok(vOk.checks.some((c) => c.name === "Skills" && c.status === "pass"));
    assert.ok(vOk.checks.some((c) => c.name === "Target config" && c.status === "pass"));
    assert.ok(vOk.checks.every((c) => ["pass", "fail", "skip", "warn"].includes(c.status)));

    const validateFail = runCli("validate", "--json", "--config", brokenCfg);
    assert.notEqual(validateFail.status, 0);
    const vFail = JSON.parse(validateFail.stdout);
    assert.equal(vFail.ok, false);
    assert.equal(vFail.summary.fail, 1);
    assert.ok(vFail.checks.some((c) => c.name === "Target config" && c.status === "fail"));

    const validateWarn = runCli("validate", "--json", {
      env: { ...process.env, NEBULA_MCP_CONFIG: brokenCfg },
    });
    assert.equal(validateWarn.status, 0);
    const vWarn = JSON.parse(validateWarn.stdout);
    assert.equal(vWarn.ok, true);
    assert.equal(vWarn.summary.warning, 1);
    assert.ok(vWarn.checks.some((c) => c.name === "Target config" && c.status === "warn"));

    const validateRepoOnly = runCli("validate", "--json", "--repo-only");
    assert.equal(validateRepoOnly.status, 0);
    assert.ok(JSON.parse(validateRepoOnly.stdout).checks.some((c) => c.status === "skip"));

    // export --json envelope
    const exportJson = runCli("export", "--client", "codex", "--json", "--config", cfgPath);
    assert.equal(exportJson.status, 0);
    const env = JSON.parse(exportJson.stdout);
    assert.equal(env.client, "codex");
    assert.equal(env.format, "toml");
    assert.equal(env.servers, 3);
    assert.equal(env.out, null);
    assert.match(env.content, /\[mcp_servers\.figma\]/);

    const outPath = path.join(tmp, "vscode.json");
    const exportOut = runCli("export", "--client", "vscode", "--json", "--config", cfgPath, "--out", outPath);
    assert.equal(exportOut.status, 0);
    const envOut = JSON.parse(exportOut.stdout);
    assert.equal(envOut.format, "json");
    assert.equal(envOut.out, outPath);
    assert.equal(JSON.parse(envOut.content).servers.figma.type, "stdio");
    assert.equal(fs.existsSync(outPath), true);

    // JSON output must stay clean even when colors are forced
    const coloredJson = runCli("list", "--json", {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.equal(coloredJson.status, 0);
    assert.equal(coloredJson.stdout.includes("\x1b["), false);
    assert.equal(JSON.parse(coloredJson.stdout).length, 45);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("diff reports unchanged, modified, missing entries, placeholders, and --json output", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-diff-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");

    const missingCfg = runCli("diff", "--config", cfgPath);
    assert.notEqual(missingCfg.status, 0);
    assert.match(missingCfg.stderr, /Config not found/);

    const installed = runCli("install", "figma", "context7", "blender", "--config", cfgPath);
    assert.equal(installed.status, 0);
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.mcpServers.context7.url = "https://example.com/custom-mcp";
    delete cfg.mcpServers.blender;
    cfg.mcpServers["my-custom"] = { command: "node", args: ["custom.js"] };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    const jsonRes = runCli("diff", "--json", "--config", cfgPath);
    assert.equal(jsonRes.status, 0);
    const items = JSON.parse(jsonRes.stdout);
    assert.ok(Array.isArray(items));
    assert.equal(items.length, 46); // 45 template servers + 1 custom entry
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));

    assert.equal(byId.figma.status, "unchanged");
    assert.deepEqual(byId.figma.placeholders, ["<YOUR_FIGMA_API_KEY>"]);
    assert.equal(byId.context7.status, "modified");
    assert.deepEqual(byId.context7.changedFields, ["url"]);
    assert.equal(byId.blender.status, "missing-in-config");
    assert.equal(byId.git.status, "missing-in-config");
    assert.equal(byId["my-custom"].status, "missing-in-template");
    assert.equal(items.filter((i) => i.status === "unchanged").length, 1);
    assert.equal(items.filter((i) => i.status === "modified").length, 1);
    assert.equal(items.filter((i) => i.status === "missing-in-config").length, 43);
    assert.equal(items.filter((i) => i.status === "missing-in-template").length, 1);

    const textRes = runCli("diff", "--config", cfgPath);
    assert.equal(textRes.status, 0);
    assert.match(textRes.stdout, /Config: /);
    assert.match(textRes.stdout, /figma\s+unchanged \[placeholders: <YOUR_FIGMA_API_KEY>\]/);
    assert.match(textRes.stdout, /context7\s+modified \(changed: url\)/);
    assert.match(textRes.stdout, /blender\s+missing-in-config/);
    assert.match(textRes.stdout, /my-custom\s+missing-in-template/);
    assert.match(textRes.stdout, /Summary: 1 unchanged, 1 modified, 1 missing-in-template, 43 missing-in-config/);
    assert.match(textRes.stdout, /Unfilled placeholders \(1\): <YOUR_FIGMA_API_KEY>/);
    assert.equal(textRes.stdout.includes("\x1b["), false);

    // Nested field changes are reported by top-level field name
    cfg.mcpServers.figma.env.FIGMA_API_KEY = "real-value";
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
    const nested = JSON.parse(runCli("diff", "--json", "--config", cfgPath).stdout);
    const figmaAfter = nested.find((i) => i.id === "figma");
    assert.equal(figmaAfter.status, "modified");
    assert.deepEqual(figmaAfter.changedFields, ["env"]);
    assert.equal(figmaAfter.placeholders, undefined);

    // Broken target config is an error with clean stdout in --json mode
    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ broken");
    const broken = runCli("diff", "--json", "--config", brokenPath);
    assert.notEqual(broken.status, 0);
    assert.equal(broken.stdout, "");
    assert.match(broken.stderr, /Invalid JSON/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("update previews outdated entries, applies with backup while preserving filled values, and supports force/json/bundle", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-update-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const installed = runCli("install", "figma", "context7", "manim", "github", "--config", cfgPath);
    assert.equal(installed.status, 0);
    const template = JSON.parse(fs.readFileSync(path.join(ROOT, "mcp_config.example.json"), "utf8")).mcpServers;

    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.mcpServers.context7.url = "https://old.example.com/mcp";
    cfg.mcpServers.context7.customField = "keep-me";
    cfg.mcpServers.figma.args = ["old-arg"];
    cfg.mcpServers.figma.env.FIGMA_API_KEY = "real-key";
    cfg.mcpServers.manim.command = "python2";
    cfg.mcpServers.manim.args = ["C:/custom/manim_server.py"];
    cfg.mcpServers.manim.env.MANIM_EXECUTABLE = "C:/custom/manim.exe";
    cfg.mcpServers.github.headers.Authorization = "Bearer real-token";
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
    const snapshot = fs.readFileSync(cfgPath, "utf8");

    // Preview (no --apply) changes nothing
    const preview = runCli("update", "--json", "--config", cfgPath);
    assert.equal(preview.status, 0);
    const report = JSON.parse(preview.stdout);
    assert.equal(report.configPath, cfgPath);
    assert.equal(report.applied, false);
    assert.equal(report.backup, null);
    assert.deepEqual(report.changes.map((c) => c.id), ["context7", "figma", "manim"]);
    assert.deepEqual(report.unchanged, ["github"]);
    assert.deepEqual(report.notInstalled, []);
    assert.ok(report.changes.every((c) => c.status === "would-update"));
    const figmaChange = report.changes.find((c) => c.id === "figma");
    assert.deepEqual(figmaChange.changedFields, ["args"]);
    assert.deepEqual(figmaChange.preserved, ["<YOUR_FIGMA_API_KEY>"]);
    assert.deepEqual(report.changes.find((c) => c.id === "context7").changedFields, ["url"]);
    assert.deepEqual(report.changes.find((c) => c.id === "manim").changedFields, ["command"]);
    assert.equal(fs.readFileSync(cfgPath, "utf8"), snapshot);
    assert.equal(fs.existsSync(`${cfgPath}.bak`), false);

    const previewText = runCli("update", "--config", cfgPath);
    assert.equal(previewText.status, 0);
    assert.match(previewText.stdout, /Outdated \(3\):/);
    assert.match(previewText.stdout, /figma\s+would update \(changed: args\)/);
    assert.match(previewText.stdout, /keeping existing value for <YOUR_FIGMA_API_KEY> \(use --force to overwrite\)/);
    assert.match(previewText.stdout, /Summary: 3 outdated, 1 up to date, 0 not installed/);
    assert.match(previewText.stdout, /No files were modified\. Run with --apply/);
    assert.equal(fs.readFileSync(cfgPath, "utf8"), snapshot);

    // --apply --dry-run still writes nothing
    const dryApply = runCli("update", "--apply", "--dry-run", "--config", cfgPath);
    assert.equal(dryApply.status, 0);
    assert.match(dryApply.stdout, /\[dry-run\] No files were modified/);
    assert.equal(fs.readFileSync(cfgPath, "utf8"), snapshot);

    // --apply writes updates with .bak backup and preserves filled placeholder values/extras
    const appliedRes = runCli("update", "--apply", "--json", "--config", cfgPath);
    assert.equal(appliedRes.status, 0);
    const applied = JSON.parse(appliedRes.stdout);
    assert.equal(applied.applied, true);
    assert.equal(applied.backup, `${cfgPath}.bak`);
    assert.ok(applied.changes.every((c) => c.status === "updated"));
    assert.equal(fs.existsSync(`${cfgPath}.bak`), true);
    assert.match(fs.readFileSync(`${cfgPath}.bak`, "utf8"), /https:\/\/old\.example\.com\/mcp/);

    const after = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.equal(after.mcpServers.context7.url, template.context7.url);
    assert.equal(after.mcpServers.context7.customField, "keep-me");
    assert.deepEqual(after.mcpServers.figma.args, template.figma.args);
    assert.equal(after.mcpServers.figma.env.FIGMA_API_KEY, "real-key");
    assert.equal(after.mcpServers.manim.command, "python");
    assert.equal(after.mcpServers.manim.args[0], "C:/custom/manim_server.py");
    assert.equal(after.mcpServers.manim.env.MANIM_EXECUTABLE, "C:/custom/manim.exe");
    assert.equal(after.mcpServers.github.headers.Authorization, "Bearer real-token");

    // Re-applying reports already up to date and creates no new backup
    const second = JSON.parse(runCli("update", "--apply", "--json", "--config", cfgPath).stdout);
    assert.equal(second.applied, false);
    assert.equal(second.backup, null);
    assert.deepEqual(second.changes, []);
    assert.deepEqual(second.unchanged, ["context7", "figma", "github", "manim"]);

    // Filled-only entry is not outdated unless --force is used
    assert.deepEqual(JSON.parse(runCli("update", "figma", "--json", "--config", cfgPath).stdout).changes, []);
    const forced = runCli("update", "figma", "--force", "--apply", "--json", "--config", cfgPath);
    assert.equal(forced.status, 0);
    const forcedReport = JSON.parse(forced.stdout);
    assert.deepEqual(forcedReport.changes.map((c) => [c.id, c.changedFields, c.status]), [
      ["figma", ["env"], "updated"],
    ]);
    const afterForce = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.equal(afterForce.mcpServers.figma.env.FIGMA_API_KEY, "<YOUR_FIGMA_API_KEY>");

    // --all includes template servers that are not installed; --bundle filters selection
    const allRes = JSON.parse(runCli("update", "--all", "--json", "--config", cfgPath).stdout);
    assert.equal(allRes.changes.length, 0);
    assert.equal(allRes.unchanged.length, 4);
    assert.equal(allRes.notInstalled.length, 41);
    const bundleRes = JSON.parse(runCli("update", "--bundle", "3d-creative", "--json", "--config", cfgPath).stdout);
    assert.deepEqual(bundleRes.notInstalled, ["3dsmax", "blender", "threejs"]);

    // Guards: unknown args, conflicting flags, missing/broken config
    assert.notEqual(runCli("update", "does-not-exist", "--config", cfgPath).status, 0);
    assert.notEqual(runCli("update", "--bundle", "nope", "--config", cfgPath).status, 0);
    assert.notEqual(runCli("update", "--all", "figma", "--config", cfgPath).status, 0);
    assert.notEqual(runCli("update", "--config", path.join(tmp, "missing.json")).status, 0);
    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ broken");
    const broken = runCli("update", "--json", "--config", brokenPath);
    assert.notEqual(broken.status, 0);
    assert.equal(broken.stdout, "");
    assert.match(broken.stderr, /Invalid JSON/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("terminal colors respect TTY, FORCE_COLOR, and NO_COLOR", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-color-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    runCli("install", "figma", "playwright", "--config", cfgPath);
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.mcpServers["my-custom"] = { command: "node" };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    // Non-TTY default: no ANSI escapes
    const plainValidate = runCli("validate", "--repo-only");
    assert.equal(plainValidate.stdout.includes("\x1b["), false);
    const plainStatus = runCli("status", "--config", cfgPath);
    assert.equal(plainStatus.stdout.includes("\x1b["), false);

    // FORCE_COLOR enables ANSI escapes
    const coloredValidate = runCli("validate", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.match(coloredValidate.stdout, /\x1b\[32mPASS\x1b\[0m/);
    const coloredFail = runCli("validate", "--config", path.join(tmp, "missing.json"), {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.match(coloredFail.stdout, /\x1b\[36mSKIP\x1b\[0m/);
    const brokenPath = path.join(tmp, "broken.json");
    fs.writeFileSync(brokenPath, "{ broken");
    const coloredWarn = runCli("validate", {
      env: { ...process.env, FORCE_COLOR: "1", NEBULA_MCP_CONFIG: brokenPath },
    });
    assert.match(coloredWarn.stdout, /\x1b\[33mWARN\x1b\[0m/);
    const coloredError = runCli("validate", "--config", brokenPath, {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.match(coloredError.stdout, /\x1b\[31mFAIL\x1b\[0m/);

    const coloredStatus = runCli("status", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.match(coloredStatus.stdout, /\x1b\[32mready\x1b\[0m/);
    assert.match(coloredStatus.stdout, /\x1b\[33mneeds values: <YOUR_FIGMA_API_KEY>\x1b\[0m/);
    assert.match(coloredStatus.stdout, /\x1b\[36mcustom \(not in catalog\)\x1b\[0m/);

    // Error messages are colored too
    const coloredErr = runCli("install", "does-not-exist", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1" },
    });
    assert.notEqual(coloredErr.status, 0);
    assert.match(coloredErr.stderr, /\x1b\[31mUnknown server\(s\): does-not-exist\x1b\[0m/);

    // NO_COLOR overrides FORCE_COLOR/TTY
    const noColorValidate = runCli("validate", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1", NO_COLOR: "1" },
    });
    assert.equal(noColorValidate.stdout.includes("\x1b["), false);
    const noColorStatus = runCli("status", "--config", cfgPath, {
      env: { ...process.env, FORCE_COLOR: "1", NO_COLOR: "1" },
    });
    assert.equal(noColorStatus.stdout.includes("\x1b["), false);

    // TERM=dumb disables colors by default, but FORCE_COLOR=1 still overrides it
    const dumbPlain = runCli("validate", "--repo-only", {
      env: { ...process.env, TERM: "dumb" },
    });
    assert.equal(dumbPlain.stdout.includes("\x1b["), false);
    const dumbForced = runCli("validate", "--repo-only", {
      env: { ...process.env, TERM: "dumb", FORCE_COLOR: "1" },
    });
    assert.match(dumbForced.stdout, /\x1b\[32mPASS\x1b\[0m/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("detect and auto-config resolve Antigravity, Claude Code, and Cursor without --config", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-detect-test-"));
  const isolatedEnv = (home, extra = {}) => {
    const env = { ...process.env, HOME: home, USERPROFILE: home, ...extra };
    for (const key of ["NEBULA_MCP_CONFIG", "AG_MCP_CONFIG", "NEBULA_SKILLS_DIR", "AG_SKILLS_DIR"]) delete env[key];
    for (const [key, value] of Object.entries(extra)) env[key] = value;
    return env;
  };
  try {
    const home = path.join(tmp, "home");
    fs.mkdirSync(path.join(home, ".cursor"), { recursive: true });
    fs.writeFileSync(path.join(home, ".cursor", "mcp.json"), JSON.stringify({ mcpServers: {} }, null, 2));

    const detectJson = runCli("detect", "--json", { env: isolatedEnv(home) });
    assert.equal(detectJson.status, 0);
    const detected = JSON.parse(detectJson.stdout);
    assert.deepEqual(detected.detected, ["cursor"]);
    assert.equal(detected.source, "auto-detected");
    assert.equal(detected.activeTarget.configPath, path.join(home, ".cursor", "mcp.json"));

    const detectText = runCli("detect", { env: isolatedEnv(home) });
    assert.equal(detectText.status, 0);
    assert.match(detectText.stdout, /cursor\s+configured/);
    assert.match(detectText.stdout, /Active target: .*\.cursor/);

    // Default install auto-selects the only detected client (Cursor) without --config
    const autoInstall = runCli("install", "context7", { env: isolatedEnv(home) });
    assert.equal(autoInstall.status, 0);
    assert.match(autoInstall.stdout, /Client: Cursor \(auto-detected\)/);
    const cursorCfg = JSON.parse(fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf8"));
    assert.ok(cursorCfg.mcpServers.context7);

    // Existing config wins over an empty client directory
    const home2 = path.join(tmp, "home2");
    fs.mkdirSync(home2, { recursive: true });
    fs.writeFileSync(
      path.join(home2, ".claude.json"),
      JSON.stringify({ mcpServers: { existing: { command: "custom" } } }, null, 2)
    );
    fs.mkdirSync(path.join(home2, ".gemini"), { recursive: true });
    const claudeInstall = runCli("install", "playwright", { env: isolatedEnv(home2) });
    assert.equal(claudeInstall.status, 0);
    assert.match(claudeInstall.stdout, /Client: Claude Code \(auto-detected\)/);
    const claudeCfg = JSON.parse(fs.readFileSync(path.join(home2, ".claude.json"), "utf8"));
    assert.ok(claudeCfg.mcpServers.existing);
    assert.ok(claudeCfg.mcpServers.playwright);
    assert.equal(fs.existsSync(path.join(home2, ".gemini", "config", "mcp_config.json")), false);

    // --client auto installs into all detected clients; init supports it too
    const home3 = path.join(tmp, "home3");
    fs.mkdirSync(path.join(home3, ".gemini", "config"), { recursive: true });
    fs.writeFileSync(path.join(home3, ".gemini", "config", "mcp_config.json"), JSON.stringify({ mcpServers: {} }, null, 2));
    fs.mkdirSync(path.join(home3, ".cursor"), { recursive: true });
    fs.writeFileSync(path.join(home3, ".cursor", "mcp.json"), JSON.stringify({ mcpServers: {} }, null, 2));

    const allInstall = runCli("install", "fetch", "--client", "auto", { env: isolatedEnv(home3) });
    assert.equal(allInstall.status, 0);
    assert.match(allInstall.stdout, /\[1\/2\] Google Antigravity/);
    assert.match(allInstall.stdout, /\[2\/2\] Cursor/);
    const agCfg = JSON.parse(fs.readFileSync(path.join(home3, ".gemini", "config", "mcp_config.json"), "utf8"));
    const curCfg = JSON.parse(fs.readFileSync(path.join(home3, ".cursor", "mcp.json"), "utf8"));
    assert.ok(agCfg.mcpServers.fetch);
    assert.ok(curCfg.mcpServers.fetch);

    const initAll = runCli("init", "--yes", "--bundle", "3d-creative", "--client", "auto", { env: isolatedEnv(home3) });
    assert.equal(initAll.status, 0);
    const agAfter = JSON.parse(fs.readFileSync(path.join(home3, ".gemini", "config", "mcp_config.json"), "utf8"));
    const curAfter = JSON.parse(fs.readFileSync(path.join(home3, ".cursor", "mcp.json"), "utf8"));
    for (const cfg of [agAfter, curAfter]) {
      assert.ok(cfg.mcpServers.blender);
      assert.ok(cfg.mcpServers["3dsmax"]);
      assert.ok(cfg.mcpServers.threejs);
    }

    // Explicit --client targets the named client even before its config exists
    const home4 = path.join(tmp, "home4");
    fs.mkdirSync(home4, { recursive: true });
    const named = runCli("install", "time", "--client", "cursor", { env: isolatedEnv(home4) });
    assert.equal(named.status, 0);
    assert.ok(JSON.parse(fs.readFileSync(path.join(home4, ".cursor", "mcp.json"), "utf8")).mcpServers.time);

    // ENV override still beats auto-detection
    const overridePath = path.join(tmp, "override.json");
    const beforeCursor = fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf8");
    const envInstall = runCli("install", "time", { env: isolatedEnv(home, { NEBULA_MCP_CONFIG: overridePath }) });
    assert.equal(envInstall.status, 0);
    assert.ok(JSON.parse(fs.readFileSync(overridePath, "utf8")).mcpServers.time);
    assert.equal(fs.readFileSync(path.join(home, ".cursor", "mcp.json"), "utf8"), beforeCursor);

    // --config and --client are mutually exclusive
    const conflict = runCli("install", "time", "--config", overridePath, "--client", "cursor", { env: isolatedEnv(home) });
    assert.notEqual(conflict.status, 0);
    assert.match(conflict.stderr, /not both/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("--with-skills installs bundled skills alongside servers and installer script works", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nebula-skills-install-test-"));
  try {
    const cfgPath = path.join(tmp, "mcp_config.json");
    const skillsDir = path.join(tmp, "skills");

    const dry = runCli("install", "--bundle", "3d-creative", "--with-skills", "--dry-run", "--config", cfgPath, "--skills-dir", skillsDir);
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, /Would install: nebula-image-first-ui, nebula-motion/);
    assert.equal(fs.existsSync(cfgPath), false);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-motion")), false);

    const res = runCli("install", "--bundle", "3d-creative", "--with-skills", "--config", cfgPath, "--skills-dir", skillsDir);
    assert.equal(res.status, 0);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(cfgPath, "utf8")).mcpServers).sort(), ["3dsmax", "blender", "threejs"]);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-motion", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-image-first-ui", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir, "nebula-security-audit", "SKILL.md")), true);

    const cfg2 = path.join(tmp, "init.json");
    const skillsDir2 = path.join(tmp, "skills2");
    const initRes = runCli("init", "--yes", "--bundle", "3d-creative", "--with-skills", "--config", cfg2, "--skills-dir", skillsDir2);
    assert.equal(initRes.status, 0);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(cfg2, "utf8")).mcpServers).sort(), ["3dsmax", "blender", "threejs"]);
    assert.equal(fs.existsSync(path.join(skillsDir2, "nebula-motion", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir2, "nebula-image-first-ui", "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(skillsDir2, "nebula-security-audit", "SKILL.md")), true);

    if (process.platform !== "win32") {
      const script = path.join(ROOT, "install.sh");
      const versionRes = spawnSync("bash", [script, "version"], { encoding: "utf8" });
      assert.equal(versionRes.status, 0);
      assert.match(versionRes.stdout, /Nebula MCP Suite v1\.3\.0/);

      const home = path.join(tmp, "home");
      fs.mkdirSync(home, { recursive: true });
      const env = { ...process.env, HOME: home, USERPROFILE: home };
      for (const key of ["NEBULA_MCP_CONFIG", "AG_MCP_CONFIG", "NEBULA_SKILLS_DIR", "AG_SKILLS_DIR"]) delete env[key];
      const planRes = spawnSync(
        "bash",
        [script, "--yes", "--bundle", "3d-creative", "--dry-run", "--with-skills"],
        { encoding: "utf8", env }
      );
      assert.equal(planRes.status, 0, planRes.stderr);
      assert.match(planRes.stdout, /Nebula init/);
      assert.match(planRes.stdout, /Servers to add \(3\): blender, 3dsmax, threejs/);
      assert.match(planRes.stdout, /Skills to install \(3\): nebula-image-first-ui, nebula-motion, nebula-security-audit/);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("missing value for value-taking flags fails fast with clean stdout", () => {
  for (const args of [
    ["install", "git", "--config"],
    ["list", "--category"],
    ["install", "--bundle"],
    ["init", "--skills-dir", "--dry-run"],
    ["export", "--client"],
    ["export", "--out-dir"],
  ]) {
    const res = runCli(...args);
    assert.notEqual(res.status, 0, `expected failure for: nebula ${args.join(" ")}`);
    assert.equal(res.stdout, "", `stdout must stay clean for: nebula ${args.join(" ")}`);
    assert.match(res.stderr, /Missing value for --/);
  }

  const ok = runCli("list", "--category", "design-ui");
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /Total: 5 servers/);
});

test("release infrastructure: CI workflow, changelog, contributing, templates, and package contents", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  assert.match(workflow, /node-version:\s*\[20,\s*22,\s*24\]/);
  assert.match(workflow, /node --test/);
  assert.match(workflow, /node bin\/cli\.js validate --repo-only/);
  assert.match(workflow, /npm pack --dry-run/);
  assert.match(workflow, /skills\/nebula-security-audit\/SKILL\.md/);
  assert.match(workflow, /Forbidden files/);

  const changelog = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8");
  assert.match(changelog, /Keep a Changelog/);
  assert.match(changelog, /## \[1\.3\.0\]/);
  assert.match(changelog, /nebula-security-audit/);

  const contributing = fs.readFileSync(path.join(ROOT, "CONTRIBUTING.md"), "utf8");
  assert.match(contributing, /Menambah MCP Server/);
  assert.match(contributing, /npm run validate/);
  assert.match(contributing, /SECURITY\.md/);

  for (const rel of [
    ".github/ISSUE_TEMPLATE/bug_report.md",
    ".github/ISSUE_TEMPLATE/feature_request.md",
    ".github/pull_request_template.md",
  ]) {
    const filePath = path.join(ROOT, rel);
    assert.equal(fs.existsSync(filePath), true, `${rel} should exist`);
    assert.ok(fs.readFileSync(filePath, "utf8").trim().length > 20, `${rel} should not be empty`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const banner = fs.readFileSync(path.join(ROOT, "assets", "banner.svg"), "utf8");
  const catalogData = JSON.parse(fs.readFileSync(path.join(ROOT, "catalog.json"), "utf8"));
  const bundlesData = JSON.parse(fs.readFileSync(path.join(ROOT, "bundles.json"), "utf8"));
  const skillCount = fs.readdirSync(path.join(ROOT, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).length;
  const bannerCounts = `${catalogData.servers.length} MCP SERVERS · ${Object.keys(bundlesData.bundles).length} BUNDLES · ${skillCount} SKILLS`;
  assert.ok(banner.includes(bannerCounts), `assets/banner.svg should show "${bannerCounts}"`);
  assert.ok(banner.includes(`${catalogData.servers.length} curated MCP servers, ${Object.keys(bundlesData.bundles).length} bundles, ${skillCount} skills`), "banner desc counts should match repo data");
  for (const entry of pkg.files) {
    if (entry.endsWith("/")) {
      assert.equal(fs.existsSync(path.join(ROOT, entry.slice(0, -1))), true, `${entry} should exist`);
    } else {
      assert.equal(fs.existsSync(path.join(ROOT, entry)), true, `${entry} should exist`);
    }
  }
  assert.ok(pkg.files.includes("CHANGELOG.md"));
  assert.ok(pkg.files.includes("CONTRIBUTING.md"));
  assert.ok(!pkg.files.includes("tests/"));
  assert.ok(!pkg.files.includes("prd.md"));

  const gitCheck = spawnSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" });
  if (gitCheck.status === 0) {
    const tracked = new Set(gitCheck.stdout.split(/\r?\n/));
    for (const entry of pkg.files) {
      if (entry.endsWith("/")) continue;
      assert.ok(tracked.has(entry), `${entry} is listed in package.json files but not tracked by git`);
    }
  }

  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  const pack = spawnSync(npmCmd, ["pack", "--dry-run", "--json"], { cwd: ROOT, encoding: "utf8" });
  if (pack.status === 0) {
    const packed = JSON.parse(pack.stdout)[0].files.map((f) => f.path);
    assert.ok(packed.includes("bin/cli.js"));
    assert.ok(packed.includes("skills/nebula-security-audit/SKILL.md"));
    assert.ok(!packed.some((p) => p.startsWith("tests/")), "tests must not be packed");
    assert.ok(!packed.includes("prd.md"), "prd.md must not be packed");
    assert.ok(!packed.some((p) => p.startsWith(".github/")), ".github must not be packed");
  }
});
