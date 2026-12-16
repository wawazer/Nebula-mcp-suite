#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "catalog.json"), "utf8"));
const bundlesData = JSON.parse(fs.readFileSync(path.join(ROOT, "bundles.json"), "utf8"));
const exampleConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "mcp_config.example.json"), "utf8"));

const PRODUCT = "Nebula MCP Suite";

const defaultConfigPath = () =>
  process.env.NEBULA_MCP_CONFIG ||
  process.env.AG_MCP_CONFIG ||
  path.join(os.homedir(), ".gemini", "config", "mcp_config.json");
const defaultSkillsDir = () =>
  process.env.NEBULA_SKILLS_DIR ||
  process.env.AG_SKILLS_DIR ||
  path.join(os.homedir(), ".gemini", "config", "skills");
const SKILLS_SRC = path.join(ROOT, "skills");

function parseArgs(argv) {
  const flags = { force: false, dryRun: false, bundle: null, category: null, config: null, skillsDir: null, client: null, out: null, version: false, help: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force" || a === "-f") flags.force = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "--version" || a === "-v") flags.version = true;
    else if ((a === "--bundle" || a === "-b") && argv[i + 1]) flags.bundle = argv[++i];
    else if ((a === "--category" || a === "-c") && argv[i + 1]) flags.category = argv[++i];
    else if (a === "--config" && argv[i + 1]) flags.config = argv[++i];
    else if (a === "--skills-dir" && argv[i + 1]) flags.skillsDir = argv[++i];
    else if (a === "--client" && argv[i + 1]) flags.client = argv[++i];
    else if ((a === "--out" || a === "-o") && argv[i + 1]) flags.out = argv[++i];
    else if (a === "--help" || a === "-h") flags.help = true;
    else positional.push(a);
  }
  return { cmd: positional[0] || "help", args: positional.slice(1), flags };
}

function findPlaceholders(obj) {
  const matches = JSON.stringify(obj).match(/<[A-Z0-9_]+>/g) || [];
  return [...new Set(matches)];
}

function cmdHelp() {
  console.log(`nebula — ${PRODUCT} CLI

Usage:
  nebula list [--category <id>]
  nebula search <query>
  nebula bundles
  nebula skills
  nebula install <server...> [--force] [--dry-run] [--config <path>]
  nebula install --bundle <name> [--force] [--dry-run] [--config <path>]
  nebula uninstall <server...> [--dry-run] [--config <path>]
  nebula uninstall --bundle <name> [--dry-run] [--config <path>]
  nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]
  nebula status [--config <path>]
  nebula validate [--config <path>]
  nebula export --client <claude|cursor|vscode|codex> [--config <path>] [--out <path>]
  nebula doctor [--config <path>]
  nebula version`);
}

function loadConfig(targetPath) {
  if (!fs.existsSync(targetPath)) return { exists: false, data: { mcpServers: {} } };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(targetPath, "utf8"));
  } catch (err) {
    console.error(`Invalid JSON at ${targetPath}: ${err.message}`);
    process.exit(1);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    console.error(`Invalid config structure at ${targetPath}: expected a JSON object.`);
    process.exit(1);
  }
  if (!data.mcpServers || typeof data.mcpServers !== "object" || Array.isArray(data.mcpServers)) {
    data.mcpServers = {};
  }
  return { exists: true, data };
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function knownServerIds() {
  return new Set([...catalog.servers.map((s) => s.id), ...Object.keys(exampleConfig.mcpServers)]);
}

function cmdVersion() {
  console.log(`${PRODUCT} v${pkg.version}`);
}

function cmdList(flags) {
  const rows = flags.category
    ? catalog.servers.filter((s) => s.category === flags.category)
    : catalog.servers;
  if (rows.length === 0) {
    console.error(`No servers found for category "${flags.category}".`);
    console.error(`Valid categories: ${Object.keys(catalog.categories).join(", ")}`);
    process.exit(1);
  }
  for (const s of rows) {
    const keyTag = s.needsKey ? " [API key]" : "";
    console.log(`${s.id.padEnd(22)} ${s.category.padEnd(18)} ${s.summary}${keyTag}`);
  }
  console.log(`\nTotal: ${rows.length} servers`);
}

function cmdSearch(args) {
  const q = args.join(" ").trim().toLowerCase();
  if (!q) {
    console.error("Usage: nebula search <query>");
    process.exit(1);
  }
  const hits = catalog.servers.filter((s) =>
    [s.id, s.category, s.summary, s.install, ...(s.tags || [])].join(" ").toLowerCase().includes(q)
  );
  if (hits.length === 0) {
    console.log(`No MCP servers matched "${q}".`);
    return;
  }
  for (const s of hits) {
    console.log(`- ${s.id} (${s.category}): ${s.summary}`);
    console.log(`  Install: ${s.install}`);
  }
}

function cmdBundles() {
  for (const [name, info] of Object.entries(bundlesData.bundles)) {
    console.log(`${name} (${info.servers.length} servers)`);
    console.log(`  ${info.description}`);
    console.log(`  Servers: ${info.servers.join(", ")}\n`);
  }
}

function cmdInstall(args, flags) {
  const selected = new Set(args);
  if (flags.bundle) {
    const b = bundlesData.bundles[flags.bundle];
    if (!b) {
      console.error(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
      process.exit(1);
    }
    for (const id of b.servers) selected.add(id);
  }
  if (selected.size === 0) {
    console.error("Specify one or more server names or --bundle <name>.");
    process.exit(1);
  }

  const unknown = [...selected].filter((id) => !exampleConfig.mcpServers[id]);
  if (unknown.length > 0) {
    console.error(`Unknown server(s): ${unknown.join(", ")}`);
    process.exit(1);
  }

  const targetPath = path.resolve(flags.config || defaultConfigPath());
  let current = { mcpServers: {} };
  const existed = fs.existsSync(targetPath);
  if (existed) {
    try {
      current = JSON.parse(fs.readFileSync(targetPath, "utf8"));
      if (!current.mcpServers || typeof current.mcpServers !== "object") current.mcpServers = {};
    } catch (err) {
      console.error(`Refusing to overwrite invalid JSON at ${targetPath}: ${err.message}`);
      process.exit(1);
    }
  }

  const added = [];
  const skipped = [];
  const placeholders = new Set();

  for (const id of selected) {
    if (current.mcpServers[id] && !flags.force) {
      skipped.push(id);
      continue;
    }
    const entry = structuredClone(exampleConfig.mcpServers[id]);
    current.mcpServers[id] = entry;
    added.push(id);
    for (const ph of findPlaceholders(entry)) placeholders.add(ph);
  }

  if (flags.dryRun) {
    console.log(`[dry-run] Target: ${targetPath}`);
    console.log(`[dry-run] Would add/update: ${added.join(", ") || "(none)"}`);
    if (skipped.length) console.log(`[dry-run] Would skip existing: ${skipped.join(", ")}`);
    if (placeholders.size) {
      console.log(`[dry-run] Placeholders to fill: ${[...placeholders].join(", ")}`);
    }
    return;
  }

  if (added.length > 0) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    if (existed) fs.copyFileSync(targetPath, `${targetPath}.bak`);
    fs.writeFileSync(targetPath, JSON.stringify(current, null, 2) + "\n", "utf8");
  }

  console.log(`Config: ${targetPath}`);
  if (added.length) console.log(`Added/updated (${added.length}): ${added.join(", ")}`);
  if (skipped.length) console.log(`Skipped existing (${skipped.length}, use --force to overwrite): ${skipped.join(", ")}`);
  if (existed && added.length) console.log(`Backup saved: ${targetPath}.bak`);
  if (placeholders.size) {
    console.log(`\nAction needed — replace these placeholders in ${targetPath}:`);
    for (const ph of placeholders) console.log(`  - ${ph}`);
  }
  console.log("\nRestart Antigravity or reload MCP Servers from Customizations.");
}

function listBundledSkills() {
  if (!fs.existsSync(SKILLS_SRC)) return [];
  return fs
    .readdirSync(SKILLS_SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(SKILLS_SRC, d.name, "SKILL.md")))
    .map((d) => {
      const text = fs.readFileSync(path.join(SKILLS_SRC, d.name, "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
      const fm = text.match(/^---\n([\s\S]*?)\n---/);
      let desc = "";
      if (fm) {
        const m = fm[1].match(/^description:\s*(?:>-?\n((?:[ \t]+.*\n?)+)|(.+))/m);
        desc = (m ? m[1] || m[2] || "" : "").replace(/\s+/g, " ").trim();
      }
      return { name: d.name, description: desc };
    });
}

function cmdSkills() {
  const skills = listBundledSkills();
  for (const s of skills) {
    console.log(`${s.name}`);
    if (s.description) console.log(`  ${s.description}\n`);
  }
  console.log(`Total: ${skills.length} bundled skill(s)`);
}

function cmdInstallSkill(args, flags) {
  const available = new Set(listBundledSkills().map((s) => s.name));
  const selected = new Set(args);
  if (selected.size === 0) {
    console.error(`Specify one or more skill names. Available: ${[...available].join(", ")}`);
    process.exit(1);
  }
  const unknown = [...selected].filter((name) => !/^[a-z0-9-]+$/.test(name) || !available.has(name));
  if (unknown.length > 0) {
    console.error(`Unknown skill(s): ${unknown.join(", ")}. Available: ${[...available].join(", ")}`);
    process.exit(1);
  }

  const targetRoot = path.resolve(flags.skillsDir || defaultSkillsDir());
  const added = [];
  const skipped = [];
  for (const name of selected) {
    const dest = path.join(targetRoot, name);
    if (fs.existsSync(dest) && !flags.force) {
      skipped.push(name);
      continue;
    }
    added.push(name);
    if (!flags.dryRun) {
      fs.mkdirSync(targetRoot, { recursive: true });
      fs.cpSync(path.join(SKILLS_SRC, name), dest, { recursive: true, force: true });
    }
  }

  if (flags.dryRun) {
    console.log(`[dry-run] Skills dir: ${targetRoot}`);
    console.log(`[dry-run] Would install: ${added.join(", ") || "(none)"}`);
    if (skipped.length) console.log(`[dry-run] Would skip existing: ${skipped.join(", ")}`);
    return;
  }
  console.log(`Skills dir: ${targetRoot}`);
  if (added.length) console.log(`Installed (${added.length}): ${added.join(", ")}`);
  if (skipped.length) console.log(`Skipped existing (${skipped.length}, use --force to overwrite): ${skipped.join(", ")}`);
  console.log("\nStart a new session or invoke /<skill-name> in Antigravity.");
}

function cmdUninstall(args, flags) {
  const selected = new Set(args);
  if (flags.bundle) {
    const b = bundlesData.bundles[flags.bundle];
    if (!b) {
      console.error(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
      process.exit(1);
    }
    for (const id of b.servers) selected.add(id);
  }
  if (selected.size === 0) {
    console.error("Specify one or more server names or --bundle <name>.");
    process.exit(1);
  }

  const known = knownServerIds();
  const unknown = [...selected].filter((id) => !known.has(id));
  if (unknown.length > 0) {
    console.error(`Unknown server(s): ${unknown.join(", ")}`);
    process.exit(1);
  }

  const targetPath = path.resolve(flags.config || defaultConfigPath());
  if (!fs.existsSync(targetPath)) {
    console.log(`Config not found: ${targetPath}`);
    console.log("Nothing to remove.");
    return;
  }
  const { data } = loadConfig(targetPath);
  const removed = [];
  const missing = [];
  for (const id of selected) {
    if (Object.prototype.hasOwnProperty.call(data.mcpServers, id)) {
      delete data.mcpServers[id];
      removed.push(id);
    } else {
      missing.push(id);
    }
  }

  if (flags.dryRun) {
    console.log(`[dry-run] Target: ${targetPath}`);
    console.log(`[dry-run] Would remove (${removed.length}): ${removed.join(", ") || "(none)"}`);
    if (missing.length) console.log(`[dry-run] Not installed: ${missing.join(", ")}`);
    return;
  }

  if (removed.length > 0) {
    fs.copyFileSync(targetPath, `${targetPath}.bak`);
    fs.writeFileSync(targetPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  }

  console.log(`Config: ${targetPath}`);
  if (removed.length) {
    console.log(`Removed (${removed.length}): ${removed.join(", ")}`);
    console.log(`Backup saved: ${targetPath}.bak`);
  }
  if (missing.length) console.log(`Not installed (${missing.length}): ${missing.join(", ")}`);
  if (removed.length === 0) console.log("No changes made.");
}

function cmdStatus(flags) {
  const targetPath = path.resolve(flags.config || defaultConfigPath());
  console.log(`Config: ${targetPath}`);
  if (!fs.existsSync(targetPath)) {
    console.log("Status: not created yet");
    return;
  }
  const { data } = loadConfig(targetPath);
  const known = knownServerIds();
  const installedIds = Object.keys(data.mcpServers).sort();
  console.log(`Installed servers: ${installedIds.length} / ${catalog.servers.length} catalog servers`);

  const allPlaceholders = new Set();
  let ready = 0;
  let incomplete = 0;
  let custom = 0;
  if (installedIds.length === 0) {
    console.log("  (none)");
  }
  for (const id of installedIds) {
    const entry = data.mcpServers[id];
    const ph = findPlaceholders(entry);
    ph.forEach((p) => allPlaceholders.add(p));
    let label;
    if (!known.has(id)) {
      custom++;
      label = "custom (not in catalog)";
    } else if (ph.length > 0) {
      incomplete++;
      label = `needs values: ${ph.join(", ")}`;
    } else {
      ready++;
      label = "ready";
    }
    console.log(`  - ${id.padEnd(22)} ${label}`);
  }

  console.log(`\nSummary: ${ready} ready, ${incomplete} needing values, ${custom} custom`);
  if (allPlaceholders.size > 0) {
    console.log(`Placeholders to replace (${allPlaceholders.size}): ${[...allPlaceholders].join(", ")}`);
  }

  const bundleRows = [];
  for (const [name, info] of Object.entries(bundlesData.bundles)) {
    const have = info.servers.filter((id) => Object.prototype.hasOwnProperty.call(data.mcpServers, id)).length;
    bundleRows.push(`${name} ${have}/${info.servers.length}`);
  }
  console.log(`Bundles: ${bundleRows.join(" · ")}`);
}

function cmdValidate(flags) {
  let failures = 0;
  const pass = (msg) => console.log(`PASS  ${msg}`);
  const fail = (msg) => {
    failures++;
    console.log(`FAIL  ${msg}`);
  };
  const section = (title, issues, okMessage) => {
    if (issues.length === 0) pass(`${title}: ${okMessage}`);
    else for (const issue of issues) fail(`${title}: ${issue}`);
  };

  // Version sync across package.json, catalog.json, bundles.json
  const versionIssues = [];
  if (catalog.version !== pkg.version) versionIssues.push(`catalog.json version ${catalog.version} != package.json ${pkg.version}`);
  if (bundlesData.version !== pkg.version) versionIssues.push(`bundles.json version ${bundlesData.version} != package.json ${pkg.version}`);
  section("Version sync", versionIssues, `all files at ${pkg.version}`);

  // Catalog metadata
  const catalogIssues = [];
  const catIds = new Set();
  if (!catalog.categories || Object.keys(catalog.categories).length === 0) catalogIssues.push("categories is empty");
  if (!Array.isArray(catalog.servers) || catalog.servers.length === 0) catalogIssues.push("servers is empty");
  for (const s of catalog.servers || []) {
    if (!s.id || catIds.has(s.id)) catalogIssues.push(`duplicate or missing id "${s.id}"`);
    catIds.add(s.id);
    if (!catalog.categories || !catalog.categories[s.category]) catalogIssues.push(`${s.id}: unknown category "${s.category}"`);
    if (!["stdio", "http"].includes(s.transport)) catalogIssues.push(`${s.id}: invalid transport "${s.transport}"`);
    if (typeof s.needsKey !== "boolean") catalogIssues.push(`${s.id}: needsKey must be boolean`);
    if (!s.summary || !s.install) catalogIssues.push(`${s.id}: missing summary or install`);
    if (!Array.isArray(s.tags) || s.tags.length === 0) catalogIssues.push(`${s.id}: tags must be a non-empty array`);
  }
  section("Catalog", catalogIssues, `${catIds.size} servers, ${Object.keys(catalog.categories || {}).length} categories valid`);

  // Example config sync + secret hygiene
  const exampleIssues = [];
  const exampleIds = new Set(Object.keys(exampleConfig.mcpServers || {}));
  for (const id of catIds) if (!exampleIds.has(id)) exampleIssues.push(`missing in mcp_config.example.json: ${id}`);
  for (const id of exampleIds) if (!catIds.has(id)) exampleIssues.push(`not in catalog.json: ${id}`);
  const secretPattern = /(ghp_[A-Za-z0-9]{10,}|github_pat_[A-Za-z0-9_]{10,}|sk-[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{12,}|eyJ[A-Za-z0-9_-]{10,}\.)/;
  for (const [id, entry] of Object.entries(exampleConfig.mcpServers || {})) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      exampleIssues.push(`${id}: entry must be an object`);
      continue;
    }
    const isHttp = typeof entry.url === "string";
    const isStdio = typeof entry.command === "string";
    if (!isHttp && !isStdio) exampleIssues.push(`${id}: needs a "url" or "command"`);
    if (isHttp && entry.command) exampleIssues.push(`${id}: has both url and command`);
    if (isStdio && entry.args !== undefined && !Array.isArray(entry.args)) exampleIssues.push(`${id}: args must be an array`);
    if (entry.env !== undefined && (typeof entry.env !== "object" || entry.env === null || Array.isArray(entry.env))) {
      exampleIssues.push(`${id}: env must be an object`);
    }
    if (secretPattern.test(JSON.stringify(entry))) exampleIssues.push(`${id}: looks like it contains a real secret/token`);
  }
  section("Example config", exampleIssues, `${exampleIds.size} entries match catalog, no obvious secrets`);

  // Bundles integrity
  const bundleIssues = [];
  const bundleNames = Object.keys(bundlesData.bundles || {});
  if (bundleNames.length === 0) bundleIssues.push("no bundles defined");
  for (const [name, b] of Object.entries(bundlesData.bundles || {})) {
    if (!/^[a-z0-9-]+$/.test(name)) bundleIssues.push(`invalid bundle name "${name}"`);
    if (!b || !Array.isArray(b.servers) || b.servers.length === 0) {
      bundleIssues.push(`${name}: servers must be a non-empty array`);
      continue;
    }
    if (typeof b.description !== "string" || !b.description.trim()) bundleIssues.push(`${name}: missing description`);
    if (new Set(b.servers).size !== b.servers.length) bundleIssues.push(`${name}: duplicate server ids`);
    for (const id of b.servers) {
      if (!catIds.has(id)) bundleIssues.push(`${name}: unknown catalog server "${id}"`);
      if (!exampleIds.has(id)) bundleIssues.push(`${name}: server "${id}" missing from example config`);
    }
  }
  section("Bundles", bundleIssues, `${bundleNames.length} bundles reference valid servers`);

  // Target config (optional)
  const targetPath = path.resolve(flags.config || defaultConfigPath());
  if (!fs.existsSync(targetPath)) {
    console.log(`SKIP  Target config not found: ${targetPath}`);
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(targetPath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail("Target config: root must be a JSON object");
      else if (!parsed.mcpServers || typeof parsed.mcpServers !== "object" || Array.isArray(parsed.mcpServers)) {
        fail("Target config: missing or invalid mcpServers object");
      } else {
        const count = Object.keys(parsed.mcpServers).length;
        pass(`Target config: ${targetPath} valid (${count} server entries)`);
      }
    } catch (err) {
      fail(`Target config: invalid JSON at ${targetPath}: ${err.message}`);
    }
  }

  if (failures > 0) {
    console.log(`\nValidation failed: ${failures} issue(s).`);
    process.exit(1);
  }
  console.log("\nValidation passed.");
}

function tomlString(value) {
  return JSON.stringify(String(value));
}

function tomlKey(key) {
  return /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key);
}

function tomlInlineTable(obj) {
  const pairs = Object.entries(obj).map(([k, v]) => `${tomlKey(k)} = ${tomlString(v)}`);
  return `{ ${pairs.join(", ")} }`;
}

function exportCodexToml(servers) {
  const blocks = [];
  for (const [id, entry] of Object.entries(servers)) {
    const lines = [`[mcp_servers.${tomlKey(id)}]`];
    if (typeof entry.url === "string") {
      lines.push(`url = ${tomlString(entry.url)}`);
      if (entry.headers && Object.keys(entry.headers).length) {
        lines.push(`http_headers = ${tomlInlineTable(entry.headers)}`);
      }
    } else {
      lines.push(`command = ${tomlString(entry.command)}`);
      if (Array.isArray(entry.args) && entry.args.length) {
        lines.push(`args = [${entry.args.map(tomlString).join(", ")}]`);
      }
      if (entry.env && Object.keys(entry.env).length) {
        lines.push(`env = ${tomlInlineTable(entry.env)}`);
      }
    }
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n") + "\n";
}

function cmdExport(flags) {
  const clientAliases = {
    claude: "claude",
    "claude-desktop": "claude",
    "claude-code": "claude",
    cursor: "cursor",
    generic: "generic",
    vscode: "vscode",
    codex: "codex",
  };
  if (!flags.client) {
    console.error(`Specify --client <${[...new Set(Object.keys(clientAliases))].join("|")}>.`);
    process.exit(1);
  }
  const client = clientAliases[flags.client.toLowerCase()];
  if (!client) {
    console.error(`Unknown client "${flags.client}". Supported: ${Object.keys(clientAliases).join(", ")}`);
    process.exit(1);
  }

  const targetPath = path.resolve(flags.config || defaultConfigPath());
  const { exists, data } = loadConfig(targetPath);
  if (!exists) {
    console.error(`Config not found: ${targetPath}`);
    process.exit(1);
  }

  const sortedEntries = Object.entries(data.mcpServers).sort(([a], [b]) => a.localeCompare(b));
  const servers = Object.fromEntries(sortedEntries);
  let content;
  if (client === "codex") {
    content = exportCodexToml(servers);
  } else if (client === "vscode") {
    const vscodeServers = {};
    for (const [id, entry] of Object.entries(servers)) {
      const next = { ...entry };
      if (typeof entry.url === "string" && !next.type) next.type = "http";
      else if (typeof entry.command === "string" && !next.type) next.type = "stdio";
      vscodeServers[id] = next;
    }
    content = JSON.stringify({ servers: vscodeServers }, null, 2) + "\n";
  } else {
    content = JSON.stringify({ mcpServers: servers }, null, 2) + "\n";
  }

  if (flags.out) {
    const outPath = path.resolve(flags.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, content, "utf8");
    console.log(`Exported ${client} config (${sortedEntries.length} server(s)) -> ${outPath}`);
  } else {
    process.stdout.write(content);
  }
}

function cmdDoctor(flags) {
  const targetPath = path.resolve(flags.config || defaultConfigPath());
  console.log(`${PRODUCT} v${pkg.version}`);
  console.log(`Catalog servers: ${catalog.servers.length}`);
  console.log(`Curated bundles: ${Object.keys(bundlesData.bundles).length}`);
  console.log(`Bundled skills:  ${listBundledSkills().length}`);
  console.log(`Target config:   ${targetPath} (${fs.existsSync(targetPath) ? "exists" : "not created yet"})`);
  for (const tool of ["node", "npx", "python", "uvx", "git", "ffmpeg"]) {
    const verFlag = tool === "ffmpeg" ? "-version" : "--version";
    const res =
      process.platform === "win32"
        ? spawnSync(`${tool} ${verFlag}`, { encoding: "utf8", shell: true })
        : spawnSync(tool, [verFlag], { encoding: "utf8" });
    const ver = res.status === 0 ? (res.stdout || res.stderr).trim().split(/\r?\n/)[0] : "NOT FOUND";
    console.log(`  ${tool.padEnd(8)} ${ver}`);
  }
}

const { cmd, args, flags } = parseArgs(process.argv.slice(2));
if (flags.version || cmd === "version") cmdVersion();
else if (flags.help || cmd === "help") cmdHelp();
else if (cmd === "list") cmdList(flags);
else if (cmd === "search") cmdSearch(args);
else if (cmd === "bundles") cmdBundles();
else if (cmd === "skills") cmdSkills();
else if (cmd === "install") cmdInstall(args, flags);
else if (cmd === "uninstall" || cmd === "remove" || cmd === "rm") cmdUninstall(args, flags);
else if (cmd === "install-skill") cmdInstallSkill(args, flags);
else if (cmd === "status" || cmd === "audit") cmdStatus(flags);
else if (cmd === "validate") cmdValidate(flags);
else if (cmd === "export") cmdExport(flags);
else if (cmd === "doctor") cmdDoctor(flags);
else {
  console.error(`Unknown command: ${cmd}`);
  cmdHelp();
  process.exit(1);
}
