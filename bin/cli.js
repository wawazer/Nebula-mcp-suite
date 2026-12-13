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
  const flags = { force: false, dryRun: false, bundle: null, category: null, config: null, skillsDir: null, version: false };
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
  nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]
  nebula doctor [--config <path>]
  nebula version`);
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
else if (cmd === "install-skill") cmdInstallSkill(args, flags);
else if (cmd === "doctor") cmdDoctor(flags);
else {
  console.error(`Unknown command: ${cmd}`);
  cmdHelp();
  process.exit(1);
}
