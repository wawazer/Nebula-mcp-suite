#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "catalog.json"), "utf8"));
const bundlesData = JSON.parse(fs.readFileSync(path.join(ROOT, "bundles.json"), "utf8"));
const exampleConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "mcp_config.example.json"), "utf8"));

const PRODUCT = "Nebula MCP Suite";

function colorEnabled() {
  if (process.env.NO_COLOR) return false;
  if (process.env.FORCE_COLOR === "0") return false;
  if (process.env.FORCE_COLOR) return true;
  if (process.env.TERM === "dumb") return false;
  return Boolean(process.stdout.isTTY);
}

function paint(text, code) {
  return colorEnabled() ? `\x1b[${code}m${text}\x1b[0m` : String(text);
}

const COLOR = { green: 32, red: 31, yellow: 33, cyan: 36 };

function logError(...args) {
  console.error(paint(args.map(String).join(" "), COLOR.red));
}

const defaultConfigPath = () =>
  process.env.NEBULA_MCP_CONFIG ||
  process.env.AG_MCP_CONFIG ||
  path.join(os.homedir(), ".gemini", "config", "mcp_config.json");
const defaultSkillsDir = () =>
  process.env.NEBULA_SKILLS_DIR ||
  process.env.AG_SKILLS_DIR ||
  path.join(os.homedir(), ".gemini", "config", "skills");
const SKILLS_SRC = path.join(ROOT, "skills");

const envConfigOverride = () => process.env.NEBULA_MCP_CONFIG || process.env.AG_MCP_CONFIG || null;

function claudeDesktopConfigPath() {
  const home = os.homedir();
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json");
  }
  if (process.platform === "win32") {
    return path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "Claude", "claude_desktop_config.json");
  }
  return path.join(home, ".config", "Claude", "claude_desktop_config.json");
}

const CLIENT_DEFS = [
  {
    id: "antigravity",
    name: "Google Antigravity",
    aliases: ["agy", "gemini"],
    configPath: () => path.join(os.homedir(), ".gemini", "config", "mcp_config.json"),
    detectDir: () => path.join(os.homedir(), ".gemini"),
  },
  {
    id: "claude-code",
    name: "Claude Code",
    aliases: ["claude"],
    configPath: () => path.join(os.homedir(), ".claude.json"),
    detectDir: () => path.join(os.homedir(), ".claude"),
  },
  {
    id: "claude-desktop",
    name: "Claude Desktop",
    aliases: ["claude-desktop"],
    configPath: claudeDesktopConfigPath,
    detectDir: () => path.dirname(claudeDesktopConfigPath()),
  },
  {
    id: "cursor",
    name: "Cursor",
    aliases: ["cursor"],
    configPath: () => path.join(os.homedir(), ".cursor", "mcp.json"),
    detectDir: () => path.join(os.homedir(), ".cursor"),
  },
];

function detectClients() {
  return CLIENT_DEFS.map((def) => {
    const configPath = def.configPath();
    const configExists = fs.existsSync(configPath);
    const detected = configExists || fs.existsSync(def.detectDir());
    return {
      id: def.id,
      name: def.name,
      configPath,
      configExists,
      detected,
      format: "mcpServers",
    };
  });
}

function resolveClientArg(value) {
  const key = String(value || "").toLowerCase();
  if (key === "auto") return { auto: true };
  if (key === "claude") {
    const claudeClients = detectClients().filter((c) => c.id === "claude-code" || c.id === "claude-desktop");
    const picked =
      claudeClients.find((c) => c.configExists) ||
      claudeClients.find((c) => c.detected) ||
      claudeClients.find((c) => c.id === "claude-code");
    return { client: picked };
  }
  const def = CLIENT_DEFS.find((d) => d.id === key || d.aliases.includes(key));
  if (!def) {
    logError(
      `Unknown client "${value}". Available: antigravity, claude-code, claude-desktop, claude, cursor, auto`
    );
    process.exit(1);
  }
  return { client: detectClients().find((c) => c.id === def.id) };
}

function makeTarget(client, source) {
  return {
    clientId: client?.id || null,
    clientName: client?.name || "Custom config",
    configPath: client?.configPath || defaultConfigPath(),
    configExists: Boolean(client ? client.configExists : fs.existsSync(path.resolve(defaultConfigPath()))),
    source,
  };
}

function resolveConfigTargets(flags, { allowMultiple = false } = {}) {
  if (flags.config && flags.client) {
    logError("Use either --config <path> or --client <name>, not both.");
    process.exit(1);
  }
  if (flags.config) {
    const resolved = path.resolve(flags.config);
    return {
      source: "explicit",
      targets: [{ clientId: null, clientName: "Custom config", configPath: resolved, configExists: fs.existsSync(resolved), source: "explicit" }],
    };
  }

  if (flags.client) {
    const parsed = resolveClientArg(flags.client);
    if (parsed.auto) {
      if (!allowMultiple) {
        logError("--client auto is only supported by init and install. Use --client <name> or --config <path>.");
        process.exit(1);
      }
      const detected = detectClients().filter((c) => c.detected);
      if (detected.length > 0) {
        return { source: "auto", targets: detected.map((c) => makeTarget(c, "auto-detected")) };
      }
      const fallback = detectClients().find((c) => c.id === "antigravity");
      return { source: "auto", targets: [makeTarget(fallback, "default")] };
    }
    return { source: "client", targets: [makeTarget(parsed.client, "client")] };
  }

  const envPath = envConfigOverride();
  if (envPath) {
    const resolved = path.resolve(envPath);
    return {
      source: "env",
      targets: [{ clientId: null, clientName: "ENV override", configPath: resolved, configExists: fs.existsSync(resolved), source: "env" }],
    };
  }

  const clients = detectClients();
  const existing = clients.find((c) => c.configExists) || clients.find((c) => c.detected);
  if (existing) {
    return { source: "auto-detected", targets: [makeTarget(existing, "auto-detected")] };
  }
  const fallback = clients.find((c) => c.id === "antigravity");
  return { source: "default", targets: [makeTarget(fallback, "default")] };
}

function resolveConfigTarget(flags) {
  return resolveConfigTargets(flags).targets[0];
}

function resolveConfigPath(flags) {
  return resolveConfigTarget(flags).configPath;
}

function parseArgs(argv) {
  const flags = { force: false, dryRun: false, bundle: null, category: null, config: null, skillsDir: null, client: null, out: null, outDir: null, all: false, inputs: false, apply: false, version: false, help: false, repoOnly: false, yes: false, json: false, withSkills: false, budget: null, timeout: null };
  const valueFlags = {
    "--bundle": "bundle",
    "-b": "bundle",
    "--category": "category",
    "-c": "category",
    "--config": "config",
    "--skills-dir": "skillsDir",
    "--client": "client",
    "--out": "out",
    "-o": "out",
    "--out-dir": "outDir",
    "--budget": "budget",
    "--timeout": "timeout",
  };
  const missingValue = (flag) => {
    logError(`Missing value for ${flag}.`);
    process.exit(1);
  };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force" || a === "-f") flags.force = true;
    else if (a === "--dry-run") flags.dryRun = true;
    else if (a === "--version" || a === "-v") flags.version = true;
    else if (a === "--repo-only") flags.repoOnly = true;
    else if (a === "--yes" || a === "-y") flags.yes = true;
    else if (a === "--json") flags.json = true;
    else if (a === "--all") flags.all = true;
    else if (a === "--inputs") flags.inputs = true;
    else if (a === "--apply") flags.apply = true;
    else if (a === "--with-skills") flags.withSkills = true;
    else if (a in valueFlags) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) missingValue(a);
      flags[valueFlags[a]] = argv[++i];
    }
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
  nebula detect [--json]
  nebula list [--category <id>] [--json]
  nebula search <query> [--json]
  nebula bundles [--json]
  nebula skills [--json]
  nebula init [--bundle <name>] [--yes] [--dry-run] [--with-skills] [--client <name|auto>] [--config <path>] [--skills-dir <path>]
  nebula install <server...> [--force] [--dry-run] [--with-skills] [--client <name|auto>] [--config <path>] [--skills-dir <path>]
  nebula install --bundle <name> [--force] [--dry-run] [--with-skills] [--client <name|auto>] [--config <path>] [--skills-dir <path>]
  nebula update [server...] [--bundle <name> | --all] [--apply] [--force] [--dry-run] [--json] [--config <path>]
  nebula uninstall <server...> [--dry-run] [--config <path>]
  nebula uninstall --bundle <name> [--dry-run] [--config <path>]
  nebula install-skill <name...> [--force] [--dry-run] [--skills-dir <path>]
  nebula status [--json] [--config <path>]
  nebula validate [--json] [--repo-only] [--config <path>]
  nebula diff [--json] [--config <path>]
  nebula export --client <claude|cursor|vscode|codex> [--json] [--config <path>] [--out <path> | --out-dir <dir>] [--inputs]
  nebula export --all --out-dir <dir> [--json] [--config <path>] [--inputs]
  nebula measure [server...] [--bundle <name>] [--budget <tokens>] [--timeout <ms>] [--json] [--config <path>]
  nebula doctor [--json] [--config <path>]
  nebula version

Environment:
  NO_COLOR=1 disables colors; FORCE_COLOR=1 forces colors for non-TTY output.`);
}

function loadConfig(targetPath) {
  if (!fs.existsSync(targetPath)) return { exists: false, data: { mcpServers: {} } };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(targetPath, "utf8"));
  } catch (err) {
    logError(`Invalid JSON at ${targetPath}: ${err.message}`);
    process.exit(1);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    logError(`Invalid config structure at ${targetPath}: expected a JSON object.`);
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
    logError(`No servers found for category "${flags.category}".`);
    logError(`Valid categories: ${Object.keys(catalog.categories).join(", ")}`);
    process.exit(1);
  }
  if (flags.json) {
    process.stdout.write(JSON.stringify(rows, null, 2) + "\n");
    return;
  }
  for (const s of rows) {
    const keyTag = s.needsKey ? " [API key]" : "";
    console.log(`${s.id.padEnd(22)} ${s.category.padEnd(18)} ${s.summary}${keyTag}`);
  }
  console.log(`\nTotal: ${rows.length} servers`);
}

function cmdSearch(args, flags) {
  const q = args.join(" ").trim().toLowerCase();
  if (!q) {
    logError("Usage: nebula search <query>");
    process.exit(1);
  }
  const hits = catalog.servers.filter((s) =>
    [s.id, s.category, s.summary, s.install, ...(s.tags || [])].join(" ").toLowerCase().includes(q)
  );
  if (flags.json) {
    process.stdout.write(JSON.stringify(hits, null, 2) + "\n");
    return;
  }
  if (hits.length === 0) {
    console.log(`No MCP servers matched "${q}".`);
    return;
  }
  for (const s of hits) {
    console.log(`- ${s.id} (${s.category}): ${s.summary}`);
    console.log(`  Install: ${s.install}`);
  }
}

function cmdDetect(flags) {
  const clients = detectClients();
  const envPath = envConfigOverride();
  const active = resolveConfigTargets({});
  const detectedIds = clients.filter((c) => c.detected).map((c) => c.id);
  if (flags.json) {
    const payload = {
      clients,
      detected: detectedIds,
      envOverride: envPath || null,
      activeTarget: active.targets[0],
      source: active.source,
    };
    process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
    return;
  }
  console.log("Detected MCP clients:");
  for (const c of clients) {
    const raw = c.configExists ? "configured" : c.detected ? "detected" : "not found";
    const colored = c.configExists
      ? paint(raw.padEnd(11), COLOR.green)
      : c.detected
      ? paint(raw.padEnd(11), COLOR.cyan)
      : raw.padEnd(11);
    console.log(`  - ${c.id.padEnd(15)} ${colored} ${c.configPath}`);
  }
  if (envPath) console.log(`ENV override: ${envPath}`);
  const target = active.targets[0];
  console.log(`\nActive target: ${target.configPath}`);
  console.log(`  Client: ${target.clientName} (${active.source})`);
  if (detectedIds.length === 0) {
    console.log("  No existing client config detected; using default Antigravity path.");
  }
  console.log("\nAuto-config examples:");
  console.log("  nebula install --bundle core-dev                  # auto-detect one client");
  console.log("  nebula install --bundle core-dev --client auto    # all detected clients");
  console.log("  nebula install --bundle core-dev --client cursor  # specific client");
}

function cmdBundles(flags) {
  if (flags.json) {
    process.stdout.write(JSON.stringify(bundlesData.bundles, null, 2) + "\n");
    return;
  }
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
      logError(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
      process.exit(1);
    }
    for (const id of b.servers) selected.add(id);
  }
  if (selected.size === 0) {
    logError("Specify one or more server names or --bundle <name>.");
    process.exit(1);
  }

  const unknown = [...selected].filter((id) => !exampleConfig.mcpServers[id]);
  if (unknown.length > 0) {
    logError(`Unknown server(s): ${unknown.join(", ")}`);
    process.exit(1);
  }

  const { targets } = resolveConfigTargets(flags, { allowMultiple: true });

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const targetPath = target.configPath;
    const multiPrefix = targets.length > 1 ? `[${i + 1}/${targets.length}] ` : "";
    let current = { mcpServers: {} };
    const existed = fs.existsSync(targetPath);
    if (existed) {
      try {
        current = JSON.parse(fs.readFileSync(targetPath, "utf8"));
        if (!current.mcpServers || typeof current.mcpServers !== "object") current.mcpServers = {};
      } catch (err) {
        logError(`Refusing to overwrite invalid JSON at ${targetPath}: ${err.message}`);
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
      if (targets.length > 1) console.log(`${multiPrefix}${target.clientName} (${target.source})`);
      console.log(`[dry-run] Target: ${targetPath}`);
      console.log(`[dry-run] Would add/update: ${added.join(", ") || "(none)"}`);
      if (skipped.length) console.log(`[dry-run] Would skip existing: ${skipped.join(", ")}`);
      if (placeholders.size) {
        console.log(`[dry-run] Placeholders to fill: ${[...placeholders].join(", ")}`);
      }
      if (i < targets.length - 1) console.log("");
      continue;
    }

    if (added.length > 0) {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      if (existed) fs.copyFileSync(targetPath, `${targetPath}.bak`);
      fs.writeFileSync(targetPath, JSON.stringify(current, null, 2) + "\n", "utf8");
    }

    if (i > 0) console.log("");
    if (targets.length > 1) console.log(`${multiPrefix}${target.clientName} (${target.source})`);
    else if (target.source === "auto-detected") console.log(`Client: ${target.clientName} (auto-detected)`);
    console.log(`Config: ${targetPath}`);
    if (added.length) console.log(`Added/updated (${added.length}): ${added.join(", ")}`);
    if (skipped.length) console.log(`Skipped existing (${skipped.length}, use --force to overwrite): ${skipped.join(", ")}`);
    if (existed && added.length) console.log(`Backup saved: ${targetPath}.bak`);
    if (placeholders.size) {
      console.log(`\nAction needed — replace these placeholders in ${targetPath}:`);
      for (const ph of placeholders) console.log(`  - ${ph}`);
    }
  }

  if (flags.withSkills) {
    const skillNames = listBundledSkills().map((s) => s.name);
    if (skillNames.length > 0) {
      if (!flags.dryRun) console.log("");
      cmdInstallSkill(skillNames, { force: flags.force, dryRun: flags.dryRun, skillsDir: flags.skillsDir });
    }
  }

  if (!flags.dryRun) console.log("\nRestart Antigravity or reload MCP Servers from Customizations.");
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function changedTopLevelFields(actual, expected) {
  const keys = [...new Set([...entryKeys(actual), ...entryKeys(expected)])];
  const fields = keys.filter((key) => stableStringify(actual?.[key]) !== stableStringify(expected?.[key])).sort();
  if (fields.length === 0 && entryKeys(actual).length === 0 && entryKeys(expected).length === 0) {
    if (stableStringify(actual) !== stableStringify(expected)) fields.push("(entry)");
  }
  return fields;
}

// Merge a template entry with the user's current entry: template structure wins,
// but values that replaced template placeholders (API keys, paths) are preserved.
function mergeTemplateEntry(template, actual, force, preserved = []) {
  if (force) return structuredClone(template);
  if (Array.isArray(template) && Array.isArray(actual)) {
    return template.map((tplItem, i) =>
      i < actual.length ? mergeTemplateEntry(tplItem, actual[i], false, preserved) : structuredClone(tplItem)
    );
  }
  if (isPlainObject(template) && isPlainObject(actual)) {
    const out = structuredClone(template);
    for (const key of Object.keys(actual)) {
      if (!Object.prototype.hasOwnProperty.call(template, key)) {
        out[key] = structuredClone(actual[key]);
      } else {
        out[key] = mergeTemplateEntry(template[key], actual[key], false, preserved);
      }
    }
    return out;
  }
  if (typeof template === "string" && typeof actual === "string" && template !== actual) {
    const templatePlaceholders = template.match(/<[A-Z0-9_]+>/g);
    const actualPlaceholders = actual.match(/<[A-Z0-9_]+>/g);
    if (templatePlaceholders && !actualPlaceholders) {
      for (const ph of templatePlaceholders) {
        if (!preserved.includes(ph)) preserved.push(ph);
      }
      return actual;
    }
  }
  return structuredClone(template);
}

function cmdUpdate(args, flags) {
  if (flags.all && (args.length > 0 || flags.bundle)) {
    logError("Use either --all or explicit server names/--bundle, not both.");
    process.exit(1);
  }
  if (flags.bundle) {
    const b = bundlesData.bundles[flags.bundle];
    if (!b) {
      logError(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
      process.exit(1);
    }
  }

  const targetPath = resolveConfigPath(flags);
  if (!fs.existsSync(targetPath)) {
    logError(`Config not found: ${targetPath}`);
    process.exit(1);
  }
  const { data } = loadConfig(targetPath);
  const template = exampleConfig.mcpServers || {};

  let selected;
  if (flags.bundle) {
    selected = new Set([...args, ...bundlesData.bundles[flags.bundle].servers]);
  } else if (flags.all) {
    selected = new Set(Object.keys(template));
  } else if (args.length > 0) {
    selected = new Set(args);
  } else {
    selected = new Set(Object.keys(data.mcpServers).filter((id) => Object.prototype.hasOwnProperty.call(template, id)));
  }

  const unknown = [...selected].filter((id) => !Object.prototype.hasOwnProperty.call(template, id));
  if (unknown.length > 0) {
    logError(`Unknown server(s): ${unknown.join(", ")}`);
    process.exit(1);
  }

  const pending = [];
  const unchanged = [];
  const notInstalled = [];
  for (const id of [...selected].sort()) {
    if (!Object.prototype.hasOwnProperty.call(data.mcpServers, id)) {
      notInstalled.push(id);
      continue;
    }
    const actual = data.mcpServers[id];
    const preserved = [];
    const merged = mergeTemplateEntry(template[id], actual, flags.force, preserved);
    if (stableStringify(merged) === stableStringify(actual)) {
      unchanged.push(id);
      continue;
    }
    const changedFields = changedTopLevelFields(actual, merged);
    if (changedFields.length === 0) changedFields.push("(entry)");
    const change = { id, changedFields };
    if (preserved.length > 0) change.preserved = preserved;
    pending.push({ ...change, merged });
  }

  const apply = Boolean(flags.apply && !flags.dryRun);
  let backup = null;
  let applied = false;
  if (apply && pending.length > 0) {
    for (const item of pending) data.mcpServers[item.id] = item.merged;
    backup = `${targetPath}.bak`;
    fs.copyFileSync(targetPath, backup);
    fs.writeFileSync(targetPath, JSON.stringify(data, null, 2) + "\n", "utf8");
    applied = true;
  }

  const changes = pending.map(({ merged, ...item }) => ({
    ...item,
    status: applied ? "updated" : "would-update",
  }));

  if (flags.json) {
    const report = { configPath: targetPath, applied, backup, changes, unchanged, notInstalled };
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return;
  }

  console.log(`Config: ${targetPath}`);
  if (changes.length === 0) {
    console.log("Already up to date.");
  } else {
    const heading = applied
      ? paint(`Updated (${changes.length}):`, COLOR.green)
      : paint(`Outdated (${changes.length}):`, COLOR.yellow);
    console.log(heading);
    for (const item of changes) {
      const label = applied ? paint("updated", COLOR.green) : paint("would update", COLOR.yellow);
      console.log(`  - ${item.id.padEnd(22)} ${label} (changed: ${item.changedFields.join(", ")})`);
      if (item.preserved?.length) {
        console.log(`    keeping existing value for ${item.preserved.join(", ")} (use --force to overwrite)`);
      }
    }
  }
  if (notInstalled.length > 0) {
    console.log(`Not installed (${notInstalled.length}): ${notInstalled.join(", ")}`);
  }
  const outdatedCount = changes.length;
  console.log(
    `\nSummary: ${outdatedCount} ${applied ? "updated" : "outdated"}, ${unchanged.length} up to date, ${notInstalled.length} not installed`
  );
  if (applied) {
    console.log(`Backup saved: ${backup}`);
    console.log("\nRestart Antigravity or reload MCP Servers from Customizations.");
  } else if (flags.dryRun && flags.apply) {
    console.log("[dry-run] No files were modified.");
  } else if (changes.length > 0) {
    console.log("No files were modified. Run with --apply to write updates (a .bak backup will be created).");
  }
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

function cmdSkills(flags) {
  const skills = listBundledSkills();
  if (flags.json) {
    process.stdout.write(JSON.stringify(skills, null, 2) + "\n");
    return;
  }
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
    logError(`Specify one or more skill names. Available: ${[...available].join(", ")}`);
    process.exit(1);
  }
  const unknown = [...selected].filter((name) => !/^[a-z0-9-]+$/.test(name) || !available.has(name));
  if (unknown.length > 0) {
    logError(`Unknown skill(s): ${unknown.join(", ")}. Available: ${[...available].join(", ")}`);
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
      logError(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
      process.exit(1);
    }
    for (const id of b.servers) selected.add(id);
  }
  if (selected.size === 0) {
    logError("Specify one or more server names or --bundle <name>.");
    process.exit(1);
  }

  const known = knownServerIds();
  const unknown = [...selected].filter((id) => !known.has(id));
  if (unknown.length > 0) {
    logError(`Unknown server(s): ${unknown.join(", ")}`);
    process.exit(1);
  }

  const targetPath = resolveConfigPath(flags);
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

function buildStatusReport(flags) {
  const targetPath = resolveConfigPath(flags);
  const bundleSummary = (installedSet) => {
    const bundles = {};
    for (const [name, info] of Object.entries(bundlesData.bundles)) {
      const have = info.servers.filter((id) => installedSet.has(id)).length;
      bundles[name] = { installed: have, total: info.servers.length };
    }
    return bundles;
  };

  if (!fs.existsSync(targetPath)) {
    return {
      configPath: targetPath,
      exists: false,
      installed: [],
      summary: { ready: 0, needsValues: 0, custom: 0, installed: 0, catalog: catalog.servers.length },
      placeholders: [],
      bundles: bundleSummary(new Set()),
    };
  }

  const { data } = loadConfig(targetPath);
  const known = knownServerIds();
  const installedIds = Object.keys(data.mcpServers).sort();
  const installedSet = new Set(installedIds);
  const allPlaceholders = new Set();
  const installed = [];
  let ready = 0;
  let needsValues = 0;
  let custom = 0;

  for (const id of installedIds) {
    const entry = data.mcpServers[id];
    const ph = findPlaceholders(entry);
    ph.forEach((p) => allPlaceholders.add(p));
    let status;
    if (!known.has(id)) {
      custom++;
      status = "custom";
    } else if (ph.length > 0) {
      needsValues++;
      status = "needs-values";
    } else {
      ready++;
      status = "ready";
    }
    installed.push({ id, status, placeholders: ph });
  }

  return {
    configPath: targetPath,
    exists: true,
    installed,
    summary: { ready, needsValues, custom, installed: installedIds.length, catalog: catalog.servers.length },
    placeholders: [...allPlaceholders],
    bundles: bundleSummary(installedSet),
  };
}

function cmdStatus(flags) {
  const report = buildStatusReport(flags);
  if (flags.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return;
  }

  console.log(`Config: ${report.configPath}`);
  if (!report.exists) {
    console.log("Status: not created yet");
    return;
  }
  console.log(`Installed servers: ${report.summary.installed} / ${report.summary.catalog} catalog servers`);

  if (report.installed.length === 0) {
    console.log("  (none)");
  }
  for (const item of report.installed) {
    let label;
    if (item.status === "custom") label = paint("custom (not in catalog)", COLOR.cyan);
    else if (item.status === "needs-values") label = paint(`needs values: ${item.placeholders.join(", ")}`, COLOR.yellow);
    else label = paint("ready", COLOR.green);
    console.log(`  - ${item.id.padEnd(22)} ${label}`);
  }

  const { ready, needsValues, custom } = report.summary;
  console.log(`\nSummary: ${ready} ready, ${needsValues} needing values, ${custom} custom`);
  if (report.placeholders.length > 0) {
    console.log(`Placeholders to replace (${report.placeholders.length}): ${report.placeholders.join(", ")}`);
  }

  const bundleRows = Object.entries(report.bundles).map(([name, info]) => `${name} ${info.installed}/${info.total}`);
  console.log(`Bundles: ${bundleRows.join(" · ")}`);
}

function entryKeys(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value) : [];
}

function buildDiffReport(flags) {
  const targetPath = resolveConfigPath(flags);
  const { data } = loadConfig(targetPath);
  const templateServers = exampleConfig.mcpServers || {};
  const actualServers = data.mcpServers || {};
  const ids = [...new Set([...Object.keys(actualServers), ...Object.keys(templateServers)])].sort();
  const items = [];

  for (const id of ids) {
    const inConfig = Object.prototype.hasOwnProperty.call(actualServers, id);
    const inTemplate = Object.prototype.hasOwnProperty.call(templateServers, id);
    if (!inTemplate) {
      const item = { id, status: "missing-in-template" };
      const placeholders = findPlaceholders(actualServers[id]);
      if (placeholders.length) item.placeholders = placeholders;
      items.push(item);
      continue;
    }
    if (!inConfig) {
      items.push({ id, status: "missing-in-config" });
      continue;
    }
    const actual = actualServers[id];
    const expected = templateServers[id];
    const placeholders = findPlaceholders(actual);
    let item;
    if (stableStringify(actual) === stableStringify(expected)) {
      item = { id, status: "unchanged" };
    } else {
      const fields = [...new Set([...entryKeys(actual), ...entryKeys(expected)])]
        .filter((key) => stableStringify(actual?.[key]) !== stableStringify(expected?.[key]))
        .sort();
      if (entryKeys(actual).length === 0 && entryKeys(expected).length === 0 && fields.length === 0) {
        fields.push("(entry)");
      }
      item = { id, status: "modified", changedFields: fields };
    }
    if (placeholders.length) item.placeholders = placeholders;
    items.push(item);
  }

  const summary = { unchanged: 0, modified: 0, "missing-in-template": 0, "missing-in-config": 0 };
  const allPlaceholders = new Set();
  for (const item of items) {
    summary[item.status]++;
    for (const ph of item.placeholders || []) allPlaceholders.add(ph);
  }
  return { configPath: targetPath, items, summary, placeholders: [...allPlaceholders] };
}

function cmdDiff(flags) {
  const targetPath = resolveConfigPath(flags);
  if (!fs.existsSync(targetPath)) {
    logError(`Config not found: ${targetPath}`);
    process.exit(1);
  }
  const report = buildDiffReport(flags);
  if (flags.json) {
    process.stdout.write(JSON.stringify(report.items, null, 2) + "\n");
    return;
  }

  console.log(`Config: ${report.configPath}`);
  const labels = {
    unchanged: paint("unchanged", COLOR.green),
    modified: paint("modified", COLOR.yellow),
    "missing-in-template": paint("missing-in-template", COLOR.cyan),
    "missing-in-config": paint("missing-in-config", COLOR.yellow),
  };
  for (const item of report.items) {
    let line = `  - ${item.id.padEnd(22)} ${labels[item.status]}`;
    if (item.changedFields?.length) line += ` (changed: ${item.changedFields.join(", ")})`;
    if (item.placeholders?.length) line += ` [placeholders: ${item.placeholders.join(", ")}]`;
    console.log(line);
  }
  const s = report.summary;
  console.log(
    `\nSummary: ${s.unchanged} unchanged, ${s.modified} modified, ${s["missing-in-template"]} missing-in-template, ${s["missing-in-config"]} missing-in-config`
  );
  if (report.placeholders.length > 0) {
    console.log(`Unfilled placeholders (${report.placeholders.length}): ${report.placeholders.join(", ")}`);
  }
}

function readSkillMeta(skillDir) {
  const skillPath = path.join(skillDir, "SKILL.md");
  if (!fs.existsSync(skillPath)) return { error: "missing SKILL.md" };
  const text = fs.readFileSync(skillPath, "utf8").replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!fm) return { error: "missing YAML frontmatter" };
  const body = fm[1];
  const nameMatch = body.match(/^name:[ \t]*(.+)$/m);
  const name = nameMatch ? nameMatch[1].trim().replace(/^["']|["']$/g, "") : "";
  const descLine = body.match(/^description:[ \t]*(.*)$/m);
  let description = "";
  if (descLine) {
    const first = descLine[1].trim();
    if (["", ">", ">-", ">+", "|", "|-", "|+"].includes(first)) {
      const parts = [];
      for (const line of body.slice(descLine.index + descLine[0].length).split("\n")) {
        if (!line.trim()) continue;
        if (/^[ \t]+\S/.test(line)) parts.push(line.trim());
        else break;
      }
      description = parts.join(" ").trim();
    } else {
      description = first;
    }
  }
  return { name, description };
}

function cmdValidate(flags) {
  const checks = [];
  const add = (status, name, message) => checks.push({ name, status, message });
  const section = (title, issues, okMessage) => {
    if (issues.length === 0) add("pass", title, okMessage);
    else for (const issue of issues) add("fail", title, issue);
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

  // Documentation sync (README.md, README.en.md, CATALOG.md) and bundled skills
  const docIssues = [];
  const serverCount = (catalog.servers || []).length;
  const categoryCounts = {};
  for (const s of catalog.servers || []) {
    categoryCounts[s.category] = (categoryCounts[s.category] || 0) + 1;
  }
  const bundledSkills = listBundledSkills();
  const skillCount = bundledSkills.length;

  const readmeSpecs = [
    {
      file: "README.md",
      headline: /\*\*(\d+)\s+MCP server terkurasi,\s*(\d+)\s+bundle terarah,\s*dan\s+(\d+)\s+skill agent/,
    },
    {
      file: "README.en.md",
      headline: /\*\*(\d+)\s+curated MCP servers,\s*(\d+)\s+focused bundles,\s*and\s+(\d+)\s+agent skills/,
    },
  ];
  for (const spec of readmeSpecs) {
    const readmePath = path.join(ROOT, spec.file);
    if (!fs.existsSync(readmePath)) {
      docIssues.push(`${spec.file}: file not found`);
      continue;
    }
    const text = fs.readFileSync(readmePath, "utf8");
    const headline = text.match(spec.headline);
    if (!headline) {
      docIssues.push(`${spec.file}: headline counts not found`);
    } else {
      const counts = [Number(headline[1]), Number(headline[2]), Number(headline[3])];
      if (counts[0] !== serverCount) docIssues.push(`${spec.file}: headline says ${counts[0]} servers, catalog has ${serverCount}`);
      if (counts[1] !== bundleNames.length) docIssues.push(`${spec.file}: headline says ${counts[1]} bundles, bundles.json has ${bundleNames.length}`);
      if (counts[2] !== skillCount) docIssues.push(`${spec.file}: headline says ${counts[2]} skills, repo has ${skillCount}`);
    }
    const badgeChecks = [
      ["MCP%20Servers", serverCount, "servers"],
      ["Bundles", bundleNames.length, "bundles"],
      ["Bundled%20Skills", skillCount, "skills"],
    ];
    for (const [label, expected, kind] of badgeChecks) {
      const badge = text.match(new RegExp(`${label}-(\\d+)-`));
      if (!badge) docIssues.push(`${spec.file}: badge for ${kind} not found`);
      else if (Number(badge[1]) !== expected) docIssues.push(`${spec.file}: badge says ${badge[1]} ${kind}, expected ${expected}`);
    }
    const readmeCats = {};
    const readmeBundles = {};
    for (const line of text.split(/\r?\n/)) {
      const cm = line.match(/^\|\s*`([a-z0-9-]+)`\s*—[^|]*\|\s*(\d+)\s*\|/);
      if (cm) readmeCats[cm[1]] = Number(cm[2]);
      const bm = line.match(/^\|\s*`([a-z0-9-]+)`\s*\|\s*(\d+)\s*\|/);
      if (bm) readmeBundles[bm[1]] = Number(bm[2]);
    }
    for (const [catId, expected] of Object.entries(categoryCounts)) {
      if (!(catId in readmeCats)) docIssues.push(`${spec.file}: missing category row "${catId}"`);
      else if (readmeCats[catId] !== expected) docIssues.push(`${spec.file}: category ${catId} says ${readmeCats[catId]} servers, catalog has ${expected}`);
    }
    for (const catId of Object.keys(readmeCats)) {
      if (!(catId in categoryCounts)) docIssues.push(`${spec.file}: unknown category row "${catId}"`);
    }
    for (const name of bundleNames) {
      const expected = bundlesData.bundles[name].servers.length;
      if (!(name in readmeBundles)) docIssues.push(`${spec.file}: missing bundle row "${name}"`);
      else if (readmeBundles[name] !== expected) docIssues.push(`${spec.file}: bundle ${name} says ${readmeBundles[name]} servers, bundles.json has ${expected}`);
    }
    for (const name of Object.keys(readmeBundles)) {
      if (!bundleNames.includes(name)) docIssues.push(`${spec.file}: unknown bundle row "${name}"`);
    }
  }

  const catalogDocPath = path.join(ROOT, "CATALOG.md");
  if (!fs.existsSync(catalogDocPath)) {
    docIssues.push("CATALOG.md: file not found");
  } else {
    const catalogText = fs.readFileSync(catalogDocPath, "utf8");
    const declared = catalogText.match(/\*\*(\d+)\s+MCP Server\*\*/i);
    if (!declared) docIssues.push("CATALOG.md: total server count declaration not found");
    else if (Number(declared[1]) !== serverCount) docIssues.push(`CATALOG.md: says ${declared[1]} servers, catalog has ${serverCount}`);
    const expectedByCategory = {};
    for (const s of catalog.servers || []) {
      if (!expectedByCategory[s.category]) expectedByCategory[s.category] = new Set();
      expectedByCategory[s.category].add(s.id);
    }
    const seenIds = new Set();
    const seenCategories = new Set();
    for (const sectionText of catalogText.split(/^##\s+/m).slice(1)) {
      const firstLine = sectionText.split(/\r?\n/)[0] || "";
      const cm = firstLine.match(/\(`([a-z0-9-]+)`\)/);
      if (!cm) continue;
      const catId = cm[1];
      seenCategories.add(catId);
      if (!catalog.categories || !catalog.categories[catId]) docIssues.push(`CATALOG.md: unknown category section "${catId}"`);
      const sectionIds = new Set();
      for (const line of sectionText.split(/\r?\n/)) {
        const rm = line.match(/^\|\s*`([^`]+)`\s*\|/);
        if (!rm) continue;
        const id = rm[1];
        if (sectionIds.has(id) || seenIds.has(id)) docIssues.push(`CATALOG.md: duplicate server id "${id}"`);
        seenIds.add(id);
        sectionIds.add(id);
        if (!catIds.has(id)) docIssues.push(`CATALOG.md: unknown server id "${id}"`);
        const entry = (catalog.servers || []).find((s) => s.id === id);
        if (entry && entry.category !== catId) docIssues.push(`CATALOG.md: "${id}" listed under ${catId}, catalog says ${entry.category}`);
      }
      const expected = expectedByCategory[catId] || new Set();
      for (const id of expected) {
        if (!sectionIds.has(id)) docIssues.push(`CATALOG.md: missing server "${id}" in category ${catId}`);
      }
      for (const id of sectionIds) {
        if (!expected.has(id)) docIssues.push(`CATALOG.md: unexpected server "${id}" in category ${catId}`);
      }
    }
    for (const catId of Object.keys(catalog.categories || {})) {
      if (!seenCategories.has(catId)) docIssues.push(`CATALOG.md: missing category section "${catId}"`);
    }
    for (const id of catIds) {
      if (!seenIds.has(id)) docIssues.push(`CATALOG.md: missing server id "${id}"`);
    }
  }
  section("Documentation", docIssues, `README/CATALOG sync with ${serverCount} servers, ${bundleNames.length} bundles, ${skillCount} skills`);

  const skillIssues = [];
  if (!fs.existsSync(SKILLS_SRC)) {
    skillIssues.push("skills directory not found");
  } else {
    const skillDirs = fs.readdirSync(SKILLS_SRC, { withFileTypes: true }).filter((d) => d.isDirectory());
    if (skillDirs.length === 0) skillIssues.push("no bundled skills found");
    for (const dir of skillDirs) {
      const meta = readSkillMeta(path.join(SKILLS_SRC, dir.name));
      if (meta.error) {
        skillIssues.push(`${dir.name}: ${meta.error}`);
        continue;
      }
      if (!meta.name) skillIssues.push(`${dir.name}: frontmatter "name" is missing`);
      else if (meta.name !== dir.name) skillIssues.push(`${dir.name}: frontmatter name "${meta.name}" != folder name "${dir.name}"`);
      else if (!/^[a-z0-9-]+$/.test(meta.name)) skillIssues.push(`${dir.name}: name must use lowercase letters, digits, and hyphens`);
      if (!meta.description) skillIssues.push(`${dir.name}: frontmatter "description" is missing`);
    }
  }
  section("Skills", skillIssues, `${skillCount} skills have valid frontmatter and folder names`);

  // Target config (optional). Explicit --config failures are strict;
  // an invalid/default local config is only a warning so repo validation stays usable.
  const targetPath = resolveConfigPath(flags);
  const explicitConfig = Boolean(flags.config);
  const targetStatus = explicitConfig ? "fail" : "warn";
  if (flags.repoOnly) {
    add("skip", "Target config", "skipped (--repo-only)");
  } else if (!fs.existsSync(targetPath)) {
    add("skip", "Target config", `not found: ${targetPath}`);
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(targetPath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        add(targetStatus, "Target config", "root must be a JSON object");
      } else if (!parsed.mcpServers || typeof parsed.mcpServers !== "object" || Array.isArray(parsed.mcpServers)) {
        add(targetStatus, "Target config", "missing or invalid mcpServers object");
      } else {
        const count = Object.keys(parsed.mcpServers).length;
        add("pass", "Target config", `${targetPath} valid (${count} server entries)`);
      }
    } catch (err) {
      add(targetStatus, "Target config", `invalid JSON at ${targetPath}: ${err.message}`);
    }
  }

  const counts = { pass: 0, fail: 0, skip: 0, warning: 0 };
  for (const c of checks) counts[c.status === "warn" ? "warning" : c.status]++;

  if (flags.json) {
    process.stdout.write(JSON.stringify({ ok: counts.fail === 0, summary: counts, checks }, null, 2) + "\n");
  } else {
    const labels = {
      pass: paint("PASS", COLOR.green),
      fail: paint("FAIL", COLOR.red),
      skip: paint("SKIP", COLOR.cyan),
      warn: paint("WARN", COLOR.yellow),
    };
    for (const c of checks) {
      const suffix = c.status === "warn" ? " (use --config <path> to validate strictly)" : "";
      console.log(`${labels[c.status]}  ${c.name}: ${c.message}${suffix}`);
    }
    console.log(`\nSummary: ${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip, ${counts.warning} warning`);
    if (counts.fail > 0) {
      console.log("Validation failed.");
    } else {
      console.log("Validation passed.");
    }
  }
  if (counts.fail > 0) process.exit(1);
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

const EXPORT_CLIENT_ALIASES = {
  claude: "claude",
  "claude-desktop": "claude",
  "claude-code": "claude",
  cursor: "cursor",
  generic: "generic",
  vscode: "vscode",
  codex: "codex",
};
const EXPORT_ALL_CLIENTS = ["claude", "cursor", "vscode", "codex"];
const EXPORT_FILENAMES = {
  claude: "claude.json",
  cursor: "cursor.json",
  vscode: "vscode.json",
  codex: "codex.toml",
};
const SENSITIVE_PLACEHOLDER = /(^|_)(API_KEY|KEY|TOKEN|SECRET|PASSWORD|PASS|AUTH|CREDENTIAL|PAT)($|_)/;

function isSensitivePlaceholder(placeholder) {
  const name = placeholder.slice(1, -1).toUpperCase();
  return SENSITIVE_PLACEHOLDER.test(name);
}

function applyVscodeInputs(servers) {
  const inputs = [];
  const ids = new Map();
  const inputIdFor = (placeholder) => {
    if (ids.has(placeholder)) return ids.get(placeholder);
    const base = placeholder.slice(1, -1).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "value";
    let id = base;
    let n = 2;
    while ([...ids.values()].includes(id)) id = `${base}-${n++}`;
    ids.set(placeholder, id);
    inputs.push({
      type: "promptString",
      id,
      description: `Enter value for ${placeholder}`,
      password: true,
    });
    return id;
  };
  const convertString = (value) =>
    value.replace(/<[A-Z0-9_]+>/g, (placeholder) =>
      isSensitivePlaceholder(placeholder) ? `\${input:${inputIdFor(placeholder)}}` : placeholder
    );
  const convert = (value) => {
    if (typeof value === "string") return convertString(value);
    if (Array.isArray(value)) return value.map(convert);
    if (value && typeof value === "object") {
      const out = {};
      for (const [k, v] of Object.entries(value)) out[k] = convert(v);
      return out;
    }
    return value;
  };
  return { servers: convert(servers), inputs };
}

function buildClientExport(client, servers, options = {}) {
  const format = client === "codex" ? "toml" : "json";
  if (client === "codex") {
    return { format, content: exportCodexToml(servers) };
  }
  if (client === "vscode") {
    let source = servers;
    let inputs = [];
    if (options.inputs) {
      const transformed = applyVscodeInputs(servers);
      source = transformed.servers;
      inputs = transformed.inputs;
    }
    const vscodeServers = {};
    for (const [id, entry] of Object.entries(source)) {
      const next = { ...entry };
      if (typeof entry.url === "string" && !next.type) next.type = "http";
      else if (typeof entry.command === "string" && !next.type) next.type = "stdio";
      vscodeServers[id] = next;
    }
    const payload = { servers: vscodeServers };
    if (options.inputs && inputs.length > 0) payload.inputs = inputs;
    return { format, content: JSON.stringify(payload, null, 2) + "\n" };
  }
  return { format, content: JSON.stringify({ mcpServers: servers }, null, 2) + "\n" };
}

function safeOutPath(rootDir, filename) {
  const root = path.resolve(rootDir);
  const outPath = path.resolve(root, filename);
  if (!outPath.startsWith(root + path.sep)) {
    logError(`Refusing to write outside output directory: ${outPath}`);
    process.exit(1);
  }
  if (fs.existsSync(outPath) && fs.lstatSync(outPath).isSymbolicLink()) {
    logError(`Refusing to overwrite symlink: ${outPath}`);
    process.exit(1);
  }
  return outPath;
}

function writeExportFile(outPath, content) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content, "utf8");
}

function cmdExport(flags) {
  if (flags.out && flags.outDir) {
    logError("Use either --out <path> or --out-dir <dir>, not both.");
    process.exit(1);
  }
  if (flags.all && flags.client) {
    logError("Use either --client <name> or --all, not both.");
    process.exit(1);
  }
  const multi = Boolean(flags.all || (flags.outDir && !flags.client));
  let clients;
  if (multi) {
    if (!flags.outDir) {
      logError("Specify --out-dir <dir> when using --all.");
      process.exit(1);
    }
    clients = [...EXPORT_ALL_CLIENTS];
  } else {
    if (!flags.client) {
      logError(`Specify --client <${[...new Set(Object.keys(EXPORT_CLIENT_ALIASES))].join("|")}> or --all --out-dir <dir>.`);
      process.exit(1);
    }
    const client = EXPORT_CLIENT_ALIASES[flags.client.toLowerCase()];
    if (!client) {
      logError(`Unknown client "${flags.client}". Supported: ${Object.keys(EXPORT_CLIENT_ALIASES).join(", ")}`);
      process.exit(1);
    }
    if (flags.inputs && client !== "vscode") {
      logError("--inputs is only supported with --client vscode.");
      process.exit(1);
    }
    clients = [client];
  }

  const targetPath = resolveConfigPath({ config: flags.config });
  const { exists, data } = loadConfig(targetPath);
  if (!exists) {
    logError(`Config not found: ${targetPath}`);
    process.exit(1);
  }

  const sortedEntries = Object.entries(data.mcpServers).sort(([a], [b]) => a.localeCompare(b));
  const servers = Object.fromEntries(sortedEntries);
  const outDir = flags.outDir ? path.resolve(flags.outDir) : null;
  if (outDir) fs.mkdirSync(outDir, { recursive: true });

  const results = [];
  for (const client of clients) {
    const { format, content } = buildClientExport(client, servers, { inputs: flags.inputs });
    let outPath = null;
    if (flags.out) {
      outPath = path.resolve(flags.out);
    } else if (outDir) {
      const filename = EXPORT_FILENAMES[client] || `${client}.json`;
      outPath = safeOutPath(outDir, filename);
    }
    if (outPath) writeExportFile(outPath, content);
    results.push({ client, format, servers: sortedEntries.length, out: outPath, content });
  }

  if (flags.json) {
    const payload = multi ? results : results[0];
    process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
    return;
  }
  for (const result of results) {
    if (result.out) {
      console.log(`Exported ${result.client} config (${result.servers} server(s)) -> ${result.out}`);
    } else {
      process.stdout.write(result.content);
    }
  }
}

class PromptCancelled extends Error {}

function createPrompter() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let closed = false;
  const lineQueue = [];
  const waiters = [];
  rl.on("line", (line) => {
    if (waiters.length > 0) waiters.shift().resolve(line);
    else lineQueue.push(line);
  });
  rl.once("close", () => {
    closed = true;
    while (waiters.length > 0) waiters.shift().resolve(null);
  });
  rl.on("SIGINT", () => {
    rl.close();
    console.log("\nCancelled. No changes made.");
    process.exit(130);
  });
  return {
    ask(query) {
      process.stdout.write(query);
      if (lineQueue.length > 0) return Promise.resolve(lineQueue.shift());
      if (closed) return Promise.resolve(null);
      return new Promise((resolve) => waiters.push({ resolve }));
    },
    close() {
      if (!closed) rl.close();
    },
  };
}

async function askText(prompter, query) {
  const ans = await prompter.ask(query);
  if (ans === null) throw new PromptCancelled();
  return ans.trim();
}

async function askValid(prompter, query, validateFn, errorMsg) {
  while (true) {
    const ans = await askText(prompter, query);
    if (validateFn(ans)) return ans;
    console.log(errorMsg);
  }
}

const isYesNo = (a) => a === "" || /^(y|yes|n|no)$/i.test(a);
const isYes = (a) => /^y/i.test(a);

function parseServerSelection(input, servers) {
  const tokens = input
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((t) => t.toLowerCase());
  if (tokens.length === 0) return null;
  const ids = new Set();
  for (const t of tokens) {
    if (t === "all" || t === "*") {
      servers.forEach((s) => ids.add(s.id));
      continue;
    }
    if (/^\d+$/.test(t)) {
      const idx = Number(t);
      if (idx < 1 || idx > servers.length) return null;
      ids.add(servers[idx - 1].id);
      continue;
    }
    const match = servers.find((s) => s.id === t);
    if (!match) return null;
    ids.add(match.id);
  }
  return [...ids];
}

async function cmdInit(flags) {
  const { targets } = resolveConfigTargets(flags, { allowMultiple: true });
  const skillsTarget = path.resolve(flags.skillsDir || defaultSkillsDir());
  const targetInfos = targets.map((target) => {
    const existing = loadConfig(target.configPath);
    const existingIds = Object.keys(existing.data.mcpServers).sort();
    return { ...target, existing, existingIds };
  });

  console.log(`Nebula init — ${PRODUCT} v${pkg.version}`);
  for (const info of targetInfos) {
    if (targetInfos.length > 1 || info.source === "auto-detected") {
      console.log(`Client: ${info.clientName} (${info.source})`);
    }
    console.log(
      `Target config: ${info.configPath} (${info.existing.exists ? `exists, ${info.existingIds.length} server(s) installed` : "not created yet"})`
    );
    if (info.existingIds.length > 0) console.log(`Installed servers: ${info.existingIds.join(", ")}`);
  }

  const yes = flags.yes;
  const prompter = yes ? null : createPrompter();
  let selectedIds = [];
  let installSkills = Boolean(flags.withSkills);

  try {
    if (yes) {
      if (!flags.bundle) {
        logError("--yes requires --bundle <name> for non-interactive init.");
        logError(`Available bundles: ${Object.keys(bundlesData.bundles).join(", ")}`);
        process.exit(1);
      }
      const bundle = bundlesData.bundles[flags.bundle];
      if (!bundle) {
        logError(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
        process.exit(1);
      }
      selectedIds = [...bundle.servers];
    } else {
      const modeAns = await askValid(
        prompter,
        "Choose mode — [1] Bundle (default), [2] Pick servers per category, [q] Cancel: ",
        (a) => a === "" || ["1", "2", "q", "cancel"].includes(a.toLowerCase()),
        "Enter 1, 2, or q."
      );
      const mode = modeAns === "" ? "1" : modeAns.toLowerCase();
      if (mode === "q" || mode === "cancel") throw new PromptCancelled();

      if (mode === "1") {
        const bundleNames = Object.keys(bundlesData.bundles);
        bundleNames.forEach((name, i) => {
          const info = bundlesData.bundles[name];
          console.log(`  ${i + 1}. ${name} (${info.servers.length} servers) — ${info.description}`);
        });
        const resolveBundle = (a) => {
          if (/^\d+$/.test(a)) {
            const idx = Number(a);
            return idx >= 1 && idx <= bundleNames.length ? bundleNames[idx - 1] : null;
          }
          const lowered = a.toLowerCase();
          return bundleNames.includes(lowered) ? lowered : null;
        };
        const bundleAns = await askValid(
          prompter,
          "Select bundle (number or name): ",
          (a) => resolveBundle(a) !== null,
          "Enter a valid bundle number or name."
        );
        const bundleName = resolveBundle(bundleAns);
        selectedIds = [...bundlesData.bundles[bundleName].servers];
        console.log(`Selected bundle: ${bundleName} (${selectedIds.join(", ")})`);
      } else {
        const chosen = new Set();
        const catEntries = Object.entries(catalog.categories);
        while (true) {
          catEntries.forEach(([id, label], i) => {
            const count = catalog.servers.filter((s) => s.category === id).length;
            console.log(`  ${i + 1}. ${id} — ${label} (${count} servers)`);
          });
          const resolveCategory = (a) => {
            if (/^\d+$/.test(a)) {
              const idx = Number(a);
              return idx >= 1 && idx <= catEntries.length ? catEntries[idx - 1][0] : null;
            }
            const lowered = a.toLowerCase();
            return catEntries.some(([id]) => id === lowered) ? lowered : null;
          };
          const catAns = await askValid(
            prompter,
            "Select category (number or id): ",
            (a) => resolveCategory(a) !== null,
            "Enter a valid category number or id."
          );
          const catId = resolveCategory(catAns);
          const servers = catalog.servers.filter((s) => s.category === catId);
          servers.forEach((s, i) => {
            const keyTag = s.needsKey ? " [API key]" : "";
            console.log(`  ${i + 1}. ${s.id}${keyTag} — ${s.summary}`);
          });
          const selAns = await askValid(
            prompter,
            "Select servers (e.g. 1,3,5 or 'all'): ",
            (a) => parseServerSelection(a, servers) !== null,
            "Enter valid server numbers/names separated by commas."
          );
          const picked = parseServerSelection(selAns, servers);
          picked.forEach((id) => chosen.add(id));
          console.log(`Selected so far: ${[...chosen].join(", ")}`);

          const moreAns = await askValid(
            prompter,
            "Add servers from another category? [y/N]: ",
            isYesNo,
            "Answer y or n."
          );
          if (!isYes(moreAns)) break;
        }
        selectedIds = [...chosen];
      }

      const bundledSkills = listBundledSkills();
      if (bundledSkills.length > 0 && !flags.withSkills) {
        const skillAns = await askValid(
          prompter,
          `Install bundled skills (${bundledSkills.map((s) => s.name).join(", ")})? [y/N]: `,
          isYesNo,
          "Answer y or n."
        );
        installSkills = isYes(skillAns);
      }
    }

    const targetPlans = targetInfos.map((info) => {
      const toAdd = selectedIds.filter((id) => !Object.prototype.hasOwnProperty.call(info.existing.data.mcpServers, id));
      const skipped = selectedIds.filter((id) => Object.prototype.hasOwnProperty.call(info.existing.data.mcpServers, id));
      const placeholders = new Set();
      for (const id of toAdd) {
        for (const ph of findPlaceholders(exampleConfig.mcpServers[id])) placeholders.add(ph);
      }
      return { ...info, toAdd, skipped, placeholders };
    });
    const skillNames = listBundledSkills().map((s) => s.name);
    const skillsToAdd = installSkills ? skillNames.filter((n) => !fs.existsSync(path.join(skillsTarget, n))) : [];
    const skillsSkip = installSkills ? skillNames.filter((n) => fs.existsSync(path.join(skillsTarget, n))) : [];

    console.log("\n=== Plan ===");
    for (const plan of targetPlans) {
      const suffix = targetPlans.length > 1 ? ` — ${plan.clientName}` : "";
      console.log(`Config target: ${plan.configPath}${suffix}`);
      console.log(`Servers to add (${plan.toAdd.length}): ${plan.toAdd.join(", ") || "(none)"}`);
      if (plan.skipped.length) {
        console.log(`Servers skipped — already installed (${plan.skipped.length}): ${plan.skipped.join(", ")}`);
      }
      if (plan.placeholders.size > 0) console.log(`Placeholders to fill: ${[...plan.placeholders].join(", ")}`);
    }
    if (installSkills) {
      console.log(`Skills target: ${skillsTarget}`);
      console.log(`Skills to install (${skillsToAdd.length}): ${skillsToAdd.join(", ") || "(none)"}`);
      if (skillsSkip.length) console.log(`Skills skipped — already exist (${skillsSkip.length}): ${skillsSkip.join(", ")}`);
    }

    if (flags.dryRun) {
      console.log("[dry-run] No files were modified.");
      return;
    }

    if (!yes) {
      const confirmAns = await askValid(prompter, "Proceed with this plan? [y/N]: ", isYesNo, "Answer y or n.");
      if (!isYes(confirmAns)) {
        console.log("Cancelled. No changes made.");
        return;
      }
    }
  } catch (err) {
    if (err instanceof PromptCancelled) {
      console.log("\nCancelled. No changes made.");
      return;
    }
    throw err;
  } finally {
    if (prompter) prompter.close();
  }

  if (selectedIds.length > 0) {
    for (const info of targetInfos) {
      cmdInstall(selectedIds, { force: false, dryRun: false, bundle: null, config: info.configPath });
    }
  }
  if (installSkills) {
    const skillNames = listBundledSkills().map((s) => s.name);
    const skillsToAdd = skillNames.filter((n) => !fs.existsSync(path.join(skillsTarget, n)));
    const skillsSkip = skillNames.filter((n) => fs.existsSync(path.join(skillsTarget, n)));
    if (skillsToAdd.length > 0) {
      cmdInstallSkill(skillsToAdd, { force: false, dryRun: false, skillsDir: skillsTarget });
    }
    if (skillsSkip.length > 0) {
      console.log(`Skipped existing skills (${skillsSkip.length}): ${skillsSkip.join(", ")}`);
    }
  }
}

const MEASURE_MAX_OUTPUT = 5 * 1024 * 1024;
const MEASURE_MAX_PAGES = 20;

class MeasureTimeoutError extends Error {
  constructor(timeoutMs) {
    super(`timed out after ${timeoutMs}ms`);
    this.name = "MeasureTimeoutError";
  }
}

function formatNumber(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function parseMeasureBudget(value) {
  if (value === null || value === undefined) return null;
  const raw = String(value);
  if (!/^\d+$/.test(raw) || Number(raw) <= 0 || !Number.isSafeInteger(Number(raw))) {
    logError(`Invalid value for --budget: "${raw}". Expected a positive integer (tokens).`);
    process.exit(1);
  }
  return Number(raw);
}

function parseMeasureTimeout(value) {
  if (value === null || value === undefined) return 15000;
  const raw = String(value);
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < 1000 || n > 120000) {
    logError(`Invalid value for --timeout: "${raw}". Expected an integer between 1000 and 120000 (ms).`);
    process.exit(1);
  }
  return n;
}

function redactMeasureError(message, entry) {
  let out = String(message || "unknown error");
  const secrets = new Set();
  const add = (value) => {
    if (typeof value !== "string") return;
    const trimmed = value.trim();
    if (trimmed.length >= 3) secrets.add(trimmed);
    const bearer = trimmed.match(/^Bearer\s+(.+)$/i);
    if (bearer && bearer[1].trim().length >= 3) secrets.add(bearer[1].trim());
  };
  if (entry && typeof entry === "object") {
    if (entry.env && typeof entry.env === "object" && !Array.isArray(entry.env)) {
      Object.values(entry.env).forEach(add);
    }
    if (entry.headers && typeof entry.headers === "object" && !Array.isArray(entry.headers)) {
      Object.values(entry.headers).forEach(add);
    }
    if (Array.isArray(entry.args)) entry.args.forEach(add);
    if (typeof entry.url === "string") {
      try {
        const url = new URL(entry.url);
        for (const value of url.searchParams.values()) add(value);
        if (url.username) add(decodeURIComponent(url.username));
        if (url.password) add(decodeURIComponent(url.password));
      } catch {}
    }
  }
  for (const secret of [...secrets].sort((a, b) => b.length - a.length)) {
    out = out.split(secret).join("[redacted]");
    const encoded = encodeURIComponent(secret);
    if (encoded !== secret && encoded.length >= 3) out = out.split(encoded).join("[redacted]");
  }
  out = out.replace(/\b(ghp_|github_pat_|sk-|AKIA)[A-Za-z0-9_-]{6,}/g, "$1[redacted]");
  out = out.replace(/(Authorization\s*[:=]\s*)(Bearer\s+)?\S+/gi, "$1$2[redacted]");
  return out.slice(0, 300);
}

function resolveSpawnCommand(command) {
  if (process.platform !== "win32") return command;
  const base = path.basename(command).toLowerCase();
  const map = {
    npx: "npx.cmd",
    npm: "npm.cmd",
    node: "node.exe",
    python: "python.exe",
    python3: "python.exe",
    uvx: "uvx.exe",
  };
  if (map[base] && command.toLowerCase() === base) return map[base];
  return command;
}

function measureStdioTools(entry, timeoutMs) {
  const command = resolveSpawnCommand(String(entry.command));
  const args = Array.isArray(entry.args) ? entry.args.map(String) : [];
  const env = { ...process.env };
  for (const [key, value] of Object.entries(entry.env || {})) env[key] = String(value);

  return new Promise((resolve, reject) => {
    let settled = false;
    let child = null;
    let timer = null;
    let stdoutBuffer = "";
    let totalStdout = 0;
    let nextId = 1;
    const pending = new Map();

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      for (const waiter of pending.values()) {
        try {
          waiter.reject(new Error("measurement ended"));
        } catch {}
      }
      pending.clear();
      if (child) {
        try {
          child.stdin?.end();
        } catch {}
        try {
          child.stdout?.destroy();
        } catch {}
        try {
          child.stderr?.destroy();
        } catch {}
        try {
          child.kill("SIGTERM");
        } catch {}
        const killTimer = setTimeout(() => {
          try {
            child.kill("SIGKILL");
          } catch {}
        }, 250);
        killTimer.unref?.();
        try {
          child.unref?.();
        } catch {}
      }
      fn(value);
    };
    const fail = (err) => settle(reject, err);
    const succeed = (value) => settle(resolve, value);

    try {
      child = spawn(command, args, {
        env,
        stdio: ["pipe", "pipe", "pipe"],
        shell: process.platform === "win32" && /\.(cmd|bat)$/i.test(command),
      });
    } catch (err) {
      reject(err);
      return;
    }

    timer = setTimeout(() => fail(new MeasureTimeoutError(timeoutMs)), timeoutMs);
    child.on("error", (err) => fail(new Error(err?.message || "spawn failed")));
    child.on("exit", (code, signal) => {
      if (!settled) {
        fail(new Error(`server exited before completing (code ${code ?? "null"}${signal ? `, signal ${signal}` : ""})`));
      }
    });
    child.stdin.on("error", () => {});

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      if (settled) return;
      totalStdout += chunk.length;
      if (totalStdout > MEASURE_MAX_OUTPUT) {
        fail(new Error("server output exceeded 5 MB limit"));
        return;
      }
      stdoutBuffer += chunk;
      let idx;
      while ((idx = stdoutBuffer.indexOf("\n")) !== -1) {
        const line = stdoutBuffer.slice(0, idx).replace(/\r$/, "").trim();
        stdoutBuffer = stdoutBuffer.slice(idx + 1);
        if (!line.startsWith("{")) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (msg && msg.id !== undefined && pending.has(msg.id)) {
          const waiter = pending.get(msg.id);
          pending.delete(msg.id);
          waiter.resolve(msg);
        }
      }
    });

    const request = (method, params) =>
      new Promise((resolveReq, rejectReq) => {
        if (settled) return rejectReq(new Error("measurement ended"));
        const id = nextId++;
        pending.set(id, { resolve: resolveReq, reject: rejectReq });
        const payload = { jsonrpc: "2.0", id, method };
        if (params !== undefined) payload.params = params;
        try {
          child.stdin.write(JSON.stringify(payload) + "\n");
        } catch (err) {
          pending.delete(id);
          rejectReq(err);
        }
      });
    const notify = (method, params) => {
      if (settled) return;
      const payload = { jsonrpc: "2.0", method };
      if (params !== undefined) payload.params = params;
      try {
        child.stdin.write(JSON.stringify(payload) + "\n");
      } catch {}
    };

    (async () => {
      try {
        const initParams = (protocolVersion) => ({
          protocolVersion,
          capabilities: {},
          clientInfo: { name: "nebula-measure", version: pkg.version },
        });
        let init = await request("initialize", initParams("2025-06-18"));
        if (init?.error) init = await request("initialize", initParams("2025-03-26"));
        if (init?.error) throw new Error(`initialize failed: ${init.error.message || "error"}`);
        notify("notifications/initialized");

        const tools = [];
        const seenCursors = new Set();
        let cursor = null;
        for (let page = 0; page < MEASURE_MAX_PAGES; page++) {
          const res = await request("tools/list", cursor ? { cursor } : {});
          if (res?.error) throw new Error(`tools/list failed: ${res.error.message || "error"}`);
          const pageTools = res?.result?.tools;
          if (Array.isArray(pageTools)) tools.push(...pageTools);
          const nextCursor = res?.result?.nextCursor;
          if (!nextCursor || seenCursors.has(nextCursor)) break;
          seenCursors.add(nextCursor);
          cursor = nextCursor;
        }
        succeed(tools);
      } catch (err) {
        fail(err);
      }
    })();
  });
}

function parseSseMessages(text) {
  const messages = [];
  const events = text.replace(/\r\n/g, "\n").split(/\n\n+/);
  for (const event of events) {
    const dataLines = event.split("\n").filter((line) => line.startsWith("data:"));
    if (dataLines.length === 0) continue;
    const combined = dataLines.map((line) => line.slice(5).trimStart()).join("\n").trim();
    if (!combined || combined === "[DONE]") continue;
    try {
      const parsed = JSON.parse(combined);
      if (Array.isArray(parsed)) messages.push(...parsed);
      else messages.push(parsed);
    } catch {
      for (const line of dataLines) {
        const one = line.slice(5).trim();
        if (!one || one === "[DONE]") continue;
        try {
          const parsed = JSON.parse(one);
          if (Array.isArray(parsed)) messages.push(...parsed);
          else messages.push(parsed);
        } catch {}
      }
    }
  }
  return messages;
}

function parseMcpHttpResponse(text, contentType, id) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  if (contentType.includes("text/event-stream") || /^data:/m.test(trimmed)) {
    const messages = parseSseMessages(trimmed);
    const match = messages.find((msg) => msg && msg.id === id);
    if (match) return match;
    const fallback = messages.find((msg) => msg && (msg.result !== undefined || msg.error !== undefined));
    if (fallback) return fallback;
    throw new Error("no JSON-RPC response in SSE stream");
  }
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("invalid JSON response from server");
  }
  if (Array.isArray(parsed)) return parsed.find((msg) => msg && msg.id === id) || parsed[0] || null;
  return parsed;
}

async function measureHttpTools(entry, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const baseHeaders = {};
  for (const [key, value] of Object.entries(entry.headers || {})) baseHeaders[key] = String(value);
  let sessionId = null;
  let nextId = 1;

  const isAbortError = (err) => err?.name === "TimeoutError" || err?.name === "AbortError";

  const call = async (method, params, { notification = false } = {}) => {
    const message = { jsonrpc: "2.0", method };
    if (!notification) message.id = nextId++;
    if (params !== undefined) message.params = params;

    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new MeasureTimeoutError(timeoutMs);
    const headers = {
      ...baseHeaders,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (sessionId) headers["mcp-session-id"] = sessionId;

    let res;
    try {
      res = await fetch(entry.url, {
        method: "POST",
        headers,
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(remaining),
      });
    } catch (err) {
      if (isAbortError(err)) throw new MeasureTimeoutError(timeoutMs);
      throw new Error(`request failed: ${err?.cause?.code || err?.message || "network error"}`);
    }

    const sessionHeader = res.headers.get("mcp-session-id");
    if (sessionHeader) sessionId = sessionHeader;

    if (notification) {
      try {
        await res.body?.cancel();
      } catch {}
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return null;
    }

    let text;
    try {
      text = await res.text();
    } catch (err) {
      if (isAbortError(err)) throw new MeasureTimeoutError(timeoutMs);
      throw err;
    }
    if (text.length > MEASURE_MAX_OUTPUT) throw new Error("server response exceeded 5 MB limit");
    const contentType = (res.headers.get("content-type") || "").toLowerCase();

    if (!res.ok) {
      try {
        const parsed = parseMcpHttpResponse(text, contentType, message.id);
        if (parsed?.error) return parsed;
      } catch {}
      throw new Error(`HTTP ${res.status}`);
    }
    const parsed = parseMcpHttpResponse(text, contentType, message.id);
    if (!parsed) throw new Error("empty response from server");
    return parsed;
  };

  const initParams = (protocolVersion) => ({
    protocolVersion,
    capabilities: {},
    clientInfo: { name: "nebula-measure", version: pkg.version },
  });
  let init = await call("initialize", initParams("2025-06-18"));
  if (init?.error) init = await call("initialize", initParams("2025-03-26"));
  if (init?.error) throw new Error(`initialize failed: ${init.error.message || "error"}`);
  await call("notifications/initialized", undefined, { notification: true });

  const tools = [];
  const seenCursors = new Set();
  let cursor = null;
  for (let page = 0; page < MEASURE_MAX_PAGES; page++) {
    const res = await call("tools/list", cursor ? { cursor } : {});
    if (res?.error) throw new Error(`tools/list failed: ${res.error.message || "error"}`);
    const pageTools = res?.result?.tools;
    if (Array.isArray(pageTools)) tools.push(...pageTools);
    const nextCursor = res?.result?.nextCursor;
    if (!nextCursor || seenCursors.has(nextCursor)) break;
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }
  return tools;
}

async function measureOneServer(id, entry, source, timeoutMs) {
  const transport = entry && typeof entry.url === "string" ? "http" : "stdio";
  const base = { id, transport, source };
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    return {
      ...base,
      status: "error",
      toolCount: null,
      schemaChars: null,
      approxTokens: null,
      error: "invalid server entry",
    };
  }

  const placeholders = findPlaceholders(entry);
  if (placeholders.length > 0) {
    return {
      ...base,
      status: "needs-values",
      toolCount: null,
      schemaChars: null,
      approxTokens: null,
      placeholders,
    };
  }

  try {
    let tools;
    if (transport === "http") {
      tools = await measureHttpTools(entry, timeoutMs);
    } else {
      if (typeof entry.command !== "string" || !entry.command.trim()) {
        throw new Error("missing command or url");
      }
      tools = await measureStdioTools(entry, timeoutMs);
    }
    const toolsSummary = tools
      .map((tool) => {
        const name = tool && typeof tool.name === "string" ? tool.name : "(unnamed)";
        const approxTokens = Math.ceil(JSON.stringify(tool ?? {}).length / 4);
        return { name, approxTokens };
      })
      .sort((a, b) => b.approxTokens - a.approxTokens || a.name.localeCompare(b.name));
    const schemaChars = JSON.stringify(tools).length;
    const approxTokens = toolsSummary.reduce((sum, tool) => sum + tool.approxTokens, 0);
    return {
      ...base,
      status: "ok",
      toolCount: tools.length,
      schemaChars,
      approxTokens,
      tools: toolsSummary,
    };
  } catch (err) {
    const timedOut = err instanceof MeasureTimeoutError || err?.name === "MeasureTimeoutError";
    return {
      ...base,
      status: timedOut ? "timeout" : "error",
      toolCount: null,
      schemaChars: null,
      approxTokens: null,
      error: timedOut ? `timed out after ${timeoutMs}ms` : redactMeasureError(err?.message || String(err), entry),
    };
  }
}

async function cmdMeasure(args, flags) {
  const budget = parseMeasureBudget(flags.budget);
  const timeoutMs = parseMeasureTimeout(flags.timeout);

  if (flags.bundle && !Object.prototype.hasOwnProperty.call(bundlesData.bundles, flags.bundle)) {
    logError(`Unknown bundle "${flags.bundle}". Available: ${Object.keys(bundlesData.bundles).join(", ")}`);
    process.exit(1);
  }

  const targetPath = resolveConfigPath(flags);
  if (!fs.existsSync(targetPath)) {
    logError(`Config not found: ${targetPath}`);
    process.exit(1);
  }
  const { data } = loadConfig(targetPath);
  const configServers = data.mcpServers || {};
  const template = exampleConfig.mcpServers || {};
  const hasEntry = (obj, id) => Object.prototype.hasOwnProperty.call(obj, id);
  const selected = new Map();
  const unknown = [];

  const addServer = (id) => {
    if (selected.has(id)) return;
    if (hasEntry(configServers, id)) {
      selected.set(id, { entry: configServers[id], source: "config" });
    } else if (hasEntry(template, id)) {
      selected.set(id, { entry: template[id], source: "template" });
    } else {
      unknown.push(id);
    }
  };

  if (flags.bundle) {
    for (const id of bundlesData.bundles[flags.bundle].servers) addServer(id);
  }
  for (const id of args) addServer(id);
  if (!flags.bundle && args.length === 0) {
    for (const id of Object.keys(configServers)) addServer(id);
  }

  if (unknown.length > 0) {
    logError(`Unknown server(s): ${[...new Set(unknown)].join(", ")}`);
    process.exit(1);
  }

  const ids = [...selected.keys()].sort();
  const results = await Promise.all(
    ids.map((id) => {
      const { entry, source } = selected.get(id);
      return measureOneServer(id, entry, source, timeoutMs);
    })
  );

  const totalTools = results.reduce((sum, r) => sum + (r.status === "ok" ? r.toolCount : 0), 0);
  const approxTokens = results.reduce((sum, r) => sum + (r.status === "ok" ? r.approxTokens : 0), 0);
  const overBudget = budget !== null && approxTokens > budget;

  if (flags.json) {
    const report = {
      configPath: targetPath,
      budget,
      timeoutMs,
      totalTools,
      approxTokens,
      overBudget,
      servers: results,
    };
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    if (overBudget) process.exitCode = 2;
    return;
  }

  console.log(`Measuring ${results.length} server(s) from ${targetPath} (timeout ${timeoutMs}ms)...`);
  console.log("");
  const idWidth = Math.max(6, ...results.map((r) => r.id.length));
  console.log(
    `  ${"Server".padEnd(idWidth)} ${"Transport".padEnd(9)} ${"Tools".padStart(5)}  ${"Approx tokens".padStart(13)}  Status`
  );
  for (const r of results) {
    const ok = r.status === "ok";
    const toolsCell = ok ? String(r.toolCount) : "-";
    const tokensCell = ok ? formatNumber(r.approxTokens) : "-";
    const statusColor =
      r.status === "ok" ? COLOR.green : r.status === "needs-values" ? COLOR.yellow : COLOR.red;
    console.log(
      `  ${r.id.padEnd(idWidth)} ${r.transport.padEnd(9)} ${toolsCell.padStart(5)}  ${tokensCell.padStart(13)}  ${paint(r.status, statusColor)}`
    );
  }
  console.log("");
  console.log(`Total: ${totalTools} tools · ~${formatNumber(approxTokens)} tokens (estimasi ±, chars/4)`);

  const topTools = results
    .filter((r) => r.status === "ok")
    .flatMap((r) => r.tools)
    .sort((a, b) => b.approxTokens - a.approxTokens || a.name.localeCompare(b.name))
    .slice(0, 5);
  if (topTools.length > 0) {
    console.log(`Top tools: ${topTools.map((t) => `${t.name} (~${formatNumber(t.approxTokens)})`).join(", ")}`);
  }

  const nonOk = results.filter((r) => r.status !== "ok");
  if (nonOk.length > 0) {
    console.log("");
    for (const r of nonOk) {
      if (r.status === "needs-values") {
        console.log(`  ${r.id}: needs values ${r.placeholders.join(", ")}`);
      } else {
        console.log(`  ${r.id}: ${r.status}${r.error ? ` (${r.error})` : ""}`);
      }
    }
  }

  if (budget !== null) {
    const pct = approxTokens === 0 ? 0 : Math.round((approxTokens / budget) * 100);
    if (!overBudget) {
      console.log(`Budget: ${formatNumber(budget)} tokens — ${paint("OK", COLOR.green)} (${pct}% terpakai)`);
    } else {
      console.log(
        paint(
          `Budget: ${formatNumber(budget)} tokens — EXCEEDED by ~${formatNumber(approxTokens - budget)} tokens (${pct}%)`,
          COLOR.red
        )
      );
      console.log("Saran: pertimbangkan uninstall server termahal atau ganti ke bundle yang lebih ringan.");
    }
  }
  if (overBudget) process.exitCode = 2;
}

function cmdDoctor(flags) {
  const targetPath = resolveConfigPath(flags);
  const tools = {};
  for (const tool of ["node", "npx", "python", "uvx", "git", "ffmpeg"]) {
    const verFlag = tool === "ffmpeg" ? "-version" : "--version";
    const res =
      process.platform === "win32"
        ? spawnSync(`${tool} ${verFlag}`, { encoding: "utf8", shell: true })
        : spawnSync(tool, [verFlag], { encoding: "utf8" });
    tools[tool] = res.status === 0 ? (res.stdout || res.stderr).trim().split(/\r?\n/)[0] : null;
  }
  const info = {
    product: PRODUCT,
    version: pkg.version,
    catalogServers: catalog.servers.length,
    curatedBundles: Object.keys(bundlesData.bundles).length,
    bundledSkills: listBundledSkills().length,
    configPath: targetPath,
    configExists: fs.existsSync(targetPath),
    tools,
  };
  if (flags.json) {
    process.stdout.write(JSON.stringify(info, null, 2) + "\n");
    return;
  }
  console.log(`${PRODUCT} v${pkg.version}`);
  console.log(`Catalog servers: ${info.catalogServers}`);
  console.log(`Curated bundles: ${info.curatedBundles}`);
  console.log(`Bundled skills:  ${info.bundledSkills}`);
  console.log(`Target config:   ${info.configPath} (${info.configExists ? "exists" : "not created yet"})`);
  for (const tool of ["node", "npx", "python", "uvx", "git", "ffmpeg"]) {
    console.log(`  ${tool.padEnd(8)} ${tools[tool] ?? "NOT FOUND"}`);
  }
}

const { cmd, args, flags } = parseArgs(process.argv.slice(2));
if (flags.version || cmd === "version") cmdVersion();
else if (flags.help || cmd === "help") cmdHelp();
else if (cmd === "list") cmdList(flags);
else if (cmd === "search") cmdSearch(args, flags);
else if (cmd === "bundles") cmdBundles(flags);
else if (cmd === "detect") cmdDetect(flags);
else if (cmd === "skills") cmdSkills(flags);
else if (cmd === "init" || cmd === "setup") await cmdInit(flags);
else if (cmd === "install") cmdInstall(args, flags);
else if (cmd === "update") cmdUpdate(args, flags);
else if (cmd === "uninstall" || cmd === "remove" || cmd === "rm") cmdUninstall(args, flags);
else if (cmd === "install-skill") cmdInstallSkill(args, flags);
else if (cmd === "status" || cmd === "audit") cmdStatus(flags);
else if (cmd === "validate") cmdValidate(flags);
else if (cmd === "diff") cmdDiff(flags);
else if (cmd === "export") cmdExport(flags);
else if (cmd === "measure") await cmdMeasure(args, flags);
else if (cmd === "doctor") cmdDoctor(flags);
else {
  logError(`Unknown command: ${cmd}`);
  cmdHelp();
  process.exit(1);
}
