<div align="center">

<img src="./assets/banner.svg" alt="Nebula MCP Suite" width="860" />

# Nebula MCP Suite

**45 curated MCP servers, 8 focused bundles, and 3 agent skills for Google Antigravity — with a zero-dependency CLI installer.**

Install only the MCP servers your project actually needs by name or bundle so RAM usage and your AI context window stay lean.

**English** · [Bahasa Indonesia](README.md)

[![Version](https://img.shields.io/badge/version-1.3.0-7C3AED?style=flat-square)](package.json)
[![MCP Servers](https://img.shields.io/badge/MCP%20Servers-45-4285F4?style=flat-square)](CATALOG.md)
[![Curated Bundles](https://img.shields.io/badge/Bundles-8-34A853?style=flat-square)](#curated-bundles)
[![Bundled Skills](https://img.shields.io/badge/Bundled%20Skills-3-FF5A1F?style=flat-square)](#repository-structure)
[![Node.js >= 20](https://img.shields.io/badge/node-%E2%89%A5%2020-brightgreen?style=flat-square)](package.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue?style=flat-square)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-FBBC05?style=flat-square)](LICENSE)

[Quick Start](#quick-start) · [Bundles & Catalog](#bundles--catalog) · [CLI Reference](#cli-reference) · [Config Locations](#mcp-config-locations) · [Plugins & Skills](#recommended-plugins--skills) · [Repo Structure](#repository-structure) · [Security](SECURITY.md)

</div>

---

> **Install strategically:** Every active MCP server registers its tool schemas with your agent at session start. Loading dozens at once bloats RAM and baseline token usage. Start with **one bundle (3–7 servers)** or pick only the exact servers your current project needs.

> **Security:** [`mcp_config.example.json`](./mcp_config.example.json) in this repository is **100% free of API keys, tokens, and personal paths**. Never commit your real `mcp_config.json` to GitHub. See [`SECURITY.md`](./SECURITY.md).

## Overview

**Nebula MCP Suite** is a curated collection of **45 MCP servers**, **8 bundles**, **3 built-in skills (`/nebula-motion`, `/nebula-image-first-ui`, & `/nebula-security-audit`)**, and **31+ Plugins/Skills** used in day-to-day workflows with **Google Antigravity** (also compatible with Claude Code, Cursor, Codex, and other standard MCP clients).

What is included:

- **Structured catalog (`CATALOG.md` & `catalog.json`)** — clear descriptions, transport modes, API key requirements, and install commands for every server.
- **8 Curated Bundles (`bundles.json`)** — ready-to-use packs by workflow (*core coding, UI/Figma design, 3D/WebGL, AI video/documents, motion graphics & Reels/TikTok animation, web debugging, databases, and documentation/knowledge bases*).
- **3 Bundled Skills:**
  - `skills/nebula-motion/SKILL.md` (`/nebula-motion`) — ready-to-use motion-craft guidelines for kinetic typography, dynamic word-highlighted captions, bento-grid infographics, and 3D explainer clips without opening After Effects or CapCut.
  - `skills/nebula-image-first-ui/SKILL.md` (`/nebula-image-first-ui`) — image-first UI workflow (set direction → generate/lock straight-on target UI image → implement 1:1 with real code → screenshot & fix visual diffs) locally with zero paid MCP dependencies.
  - `skills/nebula-security-audit/SKILL.md` (`/nebula-security-audit`) — safe security audit workflow: secret & git history scan, dependency/supply-chain review, SAST via `semgrep`, issue triage via `sentry`, MCP config audit, then fix and verify.
- **Zero-Dependency CLI (`bin/cli.js`, command `nebula`)** — `init` wizard (pick a bundle or servers per category, optionally install skills), search & environment diagnostics (`doctor`), install/uninstall servers or bundles in `mcp_config.json` (auto `.bak` backups), inspect status & placeholders (`status`), validate data (`validate`), export to Claude/Cursor/VS Code/Codex (`export`), measure each server's context-window cost (`measure`), install skills via `install-skill`, plus `--json` output for automation and `NO_COLOR`-friendly terminal colors.

Example workflows once configured:

- *"Inspect this Figma frame, build matching React components, and check WCAG contrast"* → uses `figma`, `21st`, and `antislop`
- *"Design a target UI image first, implement it 1:1 in code, and verify with a screenshot"* → uses `/nebula-image-first-ui` + `playwright` + `antislop`
- *"Create a 9:16 kinetic typography & bento infographic video using `/nebula-motion`"* → uses `nebula-motion` skill + `motion-video` bundle (`ffmpeg-studio`, `lottie-creator`, `mcp-motion`) + `remotion-dev/skills`
- *"Generate a character + video clips in Google Flow and assemble them into one video"* → uses `flow`
- *"Check for memory leaks and run a Lighthouse audit on this local page"* → uses `chrome-devtools` and `playwright`
- *"Explore a local SQLite schema and push changes to GitHub"* → uses `sqlite`, `git`, and `github`

## Why Nebula MCP Suite?

A 45-server catalog & 8 bundles built on the reference starter pack foundation, with far more complete tooling:

- **Auto-detect & auto-config** — install straight into Antigravity, Claude Code, Claude Desktop, or Cursor; `--client auto` for all at once.
- **Full lifecycle** — interactive `init` wizard, `update` (preserves API keys), `uninstall`, `status`, `diff`, `validate`.
- **Multi-client export** — Claude, Cursor, VS Code (`--inputs`), Codex (TOML).
- **Context-window friendly** — `measure` reports tool counts + approximate schema token cost per MCP server (stdio & HTTP/SSE) before or after installing, with a `--budget` guard.
- **Automation-ready & safe** — `--json`, `.bak` backups, corrupt JSON/symlink guards, docs & skill sync validation, 26 automated tests.

## Quick Start

Requires **Node.js 20+** (no `npm install`, zero external dependencies). The CLI **auto-detects** Antigravity, Claude Code, Claude Desktop, and Cursor config files — no clone or manual config path needed.

### Fastest option — one line

**Linux / macOS / WSL / Git Bash:**

```bash
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

**Windows PowerShell:**

```powershell
irm https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.ps1 | iex
```

These check Node.js 20+, launch the `init` wizard, and install into the detected client. Non-interactive (MCP + skills at once):

```bash
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash -s -- --yes --bundle core-dev --client auto --with-skills
```

**For Ubuntu / Debian users (fresh install):**

If `curl` or `Node.js 20+` is not installed yet, install `curl` first (or use `wget`) and run the installer — `install.sh` automatically detects Ubuntu/Debian and offers to install Node.js 20 LTS via `apt` (NodeSource):

```bash
sudo apt-get update && sudo apt-get install -y curl
curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

Without `curl`, you can also use `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
```

> For fully non-interactive Ubuntu setup including auto-installing Node.js 20+, set `NEBULA_INSTALL_NODE=1` before `bash`.

### npx option (no clone)

```bash
# Interactive wizard (auto-detect client):
npx -y github:wawazer/Nebula-mcp-suite init

# Install a bundle directly (add --with-skills to include bundled skills):
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --with-skills

# See detected clients and their config paths:
npx -y github:wawazer/Nebula-mcp-suite detect

# Install into every detected client at once:
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --client auto --with-skills

# Target a specific client without knowing its path:
npx -y github:wawazer/Nebula-mcp-suite install --bundle core-dev --client cursor
```

Auto-detect order: ENV override (`NEBULA_MCP_CONFIG`) → existing client config (Antigravity → Claude Code → Claude Desktop → Cursor) → detected client directory → Antigravity default.

After running `install`:

1. If the CLI prints any placeholders (such as `<YOUR_GITHUB_PAT>` or `<PATH_TO_ALLOWED_WORKSPACE_DIR>`), open the reported config file and fill in your own values.
2. Restart your client or reload MCP servers from **Additional Options (...) → MCP Servers / Customizations**.

## Bundles & Catalog

### Curated Bundles

Each bundle includes 3–7 focused servers so you can get productive right away without overloading your agent:

| Bundle | Servers | Focus & Included Servers |
| --- | :---: | --- |
| `core-dev` | 7 | Everyday coding essentials: `git`, `github`, `filesystem`, `context7`, `fetch`, `memory`, `sequential-thinking` |
| `design-ui` | 5 | Designers & frontend dev: `figma`, `cursor-talk-to-figma`, `21st`, `antislop`, `playwright` |
| `3d-creative` | 3 | 3D & WebGL creators: `blender`, `3dsmax`, `threejs` |
| `content-video` | 5 | AI video & document tooling: `flow`, `youtube-transcript`, `docx`, `excel`, `fetch` |
| `motion-video` | 7 | Animated videos & motion graphics without After Effects: `ffmpeg-studio`, `ffmpeg`, `lottie-creator`, `mcp-motion`, `21st`, `threejs`, `playwright` |
| `web-debug` | 5 | Browser testing, audits & research: `playwright`, `chrome-devtools`, `browser-mcp`, `fetch`, `duckduckgo` |
| `data-db` | 5 | Databases & spreadsheets: `sqlite`, `dbhub`, `excel`, `filesystem`, `time` |
| `docs-knowledge` | 5 | Documentation & knowledge bases: `notion`, `markitdown`, `fetch`, `memory`, `context7` |

### Motion Graphics & Animated Video

Set up **kinetic typography, dynamic TikTok/Reels/Shorts captions, bento-grid infographics, and 2D/3D explainer animations** straight inside Antigravity without opening After Effects or CapCut:

```bash
# 1. Install the animation & video editing MCP bundle
node bin/cli.js install --bundle motion-video

# 2. Install the bundled /nebula-motion skill into ~/.gemini/config/skills
node bin/cli.js install-skill nebula-motion
# (Or install per workspace with --skills-dir .agents/skills)

# 3. Optional for React/Remotion animated videos:
npx skills add remotion-dev/skills

# 4. Alternative HTML/GSAP/Three.js explainer + MP4 export:
# Install `bang-motion` (https://github.com/bangtutorial/bang-motion)
```

#### Copy-Paste Prompts

- **9:16 Kinetic Typography & Bento Infographic (`9:16`):**
  > *"Using `/nebula-motion` (or `bang-motion`), create a `1080x1920` 20s vertical video on 3 AI coding tips: kinetic typography hook, animated bento-grid infographic cards, TikTok safe-zone captions, and export as `H.264 + yuv420p` MP4."*
- **Auto-Caption & Silence Trim (`ffmpeg-studio` + `ffmpeg`):**
  > *"Remove silent pauses from `raw.mp4`, crop cleanly to `9:16` for TikTok/Reels, burn in word-highlighted captions, and export an upload-ready MP4."*
- **Figma to React + Accessibility Audit (`figma` + `21st` + `antislop` + `ui-ux-designer`):**
  > *"Inspect this Figma frame, build matching React components, verify WCAG AA color contrast, and capture a Playwright verification screenshot."*

### MCP Categories (`45` Servers)

| Category | Count | Servers |
| --- | :---: | --- |
| `design-ui` — Design, UI/UX & Frontend | 5 | `21st`, `figma`, `cursor-talk-to-figma`, `figcraft`, `antislop` |
| `3d-game` — 3D, Animation & Game Dev | 7 | `blender`, `3dsmax`, `threejs`, `manim`, `mcp-motion`, `lottie-creator`, `lottiefiles` |
| `content-docs` — Content, Video & Documents | 8 | `flow`, `ffmpeg-studio`, `ffmpeg`, `youtube-transcript`, `docx`, `excel`, `markitdown`, `notion` |
| `browser-research` — Browser, Scraping & Research | 10 | `playwright`, `puppeteer`, `browser-mcp`, `chrome-devtools`, `fetch`, `firecrawl`, `duckduckgo`, `arxiv`, `context7`, `tavily` |
| `dev-cloud` — Coding, Database, Cloud & Utilities | 15 | `git`, `github`, `filesystem`, `sqlite`, `dbhub`, `replit`, `cloudflare`, `memory`, `sequential-thinking`, `time`, `omp`, `omp-worker`, `semgrep`, `sentry`, `supabase` |

Browse the full 45-server reference table in **[CATALOG.md](./CATALOG.md)**, or inspect the clean JSON template in **[mcp_config.example.json](./mcp_config.example.json)**.

## CLI Reference

Run via `node bin/cli.js <command>` (or `npx github:wawazer/Nebula-mcp-suite <command>`):

| Command | Description | Options |
| --- | --- | --- |
| `detect` | Detect available MCP clients and their config locations (Antigravity/Claude/Cursor) | `--json` |
| `list` | List all MCP servers in the catalog | `-c, --category <id>`, `--json` |
| `search <query>` | Search servers by name, summary, or tag | `--json` |
| `bundles` | Show all curated starter bundles | `--json` |
| `skills` | List built-in agent skills in this repository | `--json` |
| `init` | Interactive wizard: pick a bundle or servers per category, optionally install skills, preview & confirm | `--bundle <name>`, `-y, --yes`, `--dry-run`, `--with-skills`, `--client <antigravity\|claude-code\|claude-desktop\|claude\|cursor\|auto>`, `--config <path>`, `--skills-dir <path>` |
| `install [server...]` | Merge selected servers into the client config (auto-detected; auto `.bak` backup) | `-b, --bundle <name>`, `-f, --force`, `--dry-run`, `--with-skills`, `--client <antigravity\|claude-code\|claude-desktop\|claude\|cursor\|auto>`, `--config <path>`, `--skills-dir <path>` |
| `update [server...]` | Sync installed entries with the latest template (preview by default; `--apply` writes with `.bak` backup; filled placeholders are preserved unless `--force`) | `-b, --bundle <name>`, `--all`, `--apply`, `-f, --force`, `--dry-run`, `--json`, `--config <path>` |
| `uninstall [server...]` | Remove selected servers from `mcp_config.json` (auto `.bak` backup) | `-b, --bundle <name>`, `--dry-run`, `--config <path>` |
| `install-skill <name...>` | Copy bundled skills to your Antigravity skills folder | `-f, --force`, `--dry-run`, `--skills-dir <path>` |
| `status` | Summarize installed servers, remaining placeholders, custom entries, and bundle coverage | `--json`, `--config <path>` |
| `validate` | Validate catalog/bundle/example sync, docs (README/CATALOG), skill frontmatter, plus the target config file | `--json`, `--repo-only`, `--config <path>` |
| `diff` | Compare target config entries against the template (`unchanged`, `modified`, `missing-in-template`, `missing-in-config`, unfilled placeholders) | `--json`, `--config <path>` |
| `export` | Export the config to Claude/Cursor (`mcpServers`), VS Code (`servers`), or Codex (TOML) format | `--client <claude\|cursor\|vscode\|codex>`, `--all`, `--out-dir <dir>`, `--inputs` (VS Code), `--json`, `--config <path>`, `-o, --out <path>` |
| `measure [server...]` | Measure tool count + approximate schema tokens for each MCP server via MCP handshake (`initialize` → `tools/list`), supporting stdio & HTTP/SSE; placeholders are skipped | `-b, --bundle <name>`, `--budget <tokens>` (exit 2 when exceeded), `--timeout <ms>` (default 15000), `--json`, `--config <path>` |
| `doctor` | Check `node`, `npx`, `python`, `uvx`, `git`, `ffmpeg`, and target config status | `--json`, `--config <path>` |
| `version` | Print the Nebula MCP Suite version | `-v, --version` |

### Usage Examples

```bash
# Search MCP servers for 3D or Figma
node bin/cli.js search 3d
node bin/cli.js list --category design-ui

# Preview changes first without modifying your config
node bin/cli.js install --bundle design-ui --dry-run

# Install specific servers only
node bin/cli.js install context7 playwright sqlite

# Auto-detect without --config, or target specific/all clients
node bin/cli.js detect
node bin/cli.js install --bundle core-dev
node bin/cli.js install --bundle core-dev --with-skills
node bin/cli.js install --bundle core-dev --client auto --with-skills
node bin/cli.js install --bundle core-dev --client cursor

# Target a custom config file (e.g. Claude Desktop or Cursor)
node bin/cli.js install --bundle core-dev --config ./my-mcp-config.json

# Check installed status & unfilled placeholders, then validate repo data
node bin/cli.js status
node bin/cli.js validate
node bin/cli.js validate --repo-only

# Inspect config differences against the template (including changed fields)
node bin/cli.js diff
node bin/cli.js diff --json

# Apply template updates to installed entries (`.bak` backup, filled values stay safe)
node bin/cli.js update
node bin/cli.js update --apply
node bin/cli.js update --bundle core-dev --json
node bin/cli.js update figma --force --apply

# Interactive wizard (or non-interactive with --yes)
node bin/cli.js init
node bin/cli.js init --yes --bundle 3d-creative --dry-run

# Machine-readable JSON output for scripting/automation
node bin/cli.js list --category design-ui --json
node bin/cli.js status --json
node bin/cli.js validate --json --repo-only

# Export the same config to other clients
node bin/cli.js export --client vscode --out ./.vscode/mcp.json
node bin/cli.js export --client codex --out ~/.codex/config.toml

# Export all clients at once into one directory (claude.json, cursor.json, vscode.json, codex.toml)
node bin/cli.js export --all --out-dir ./exported
node bin/cli.js export --all --out-dir ./exported --json

# VS Code: turn sensitive placeholders into promptString inputs (${input:...})
node bin/cli.js export --client vscode --inputs --out ./.vscode/mcp.json

# Remove servers or a bundle you no longer use (still creates a `.bak` backup)
node bin/cli.js uninstall playwright
node bin/cli.js uninstall --bundle motion-video --dry-run

# Measure context-window cost of installed servers / preview a bundle / enforce a budget
node bin/cli.js measure
node bin/cli.js measure --bundle core-dev
node bin/cli.js measure figma github --json --budget 20000
```

> **Safe by default:** `install` **skips** servers already present in your `mcp_config.json` so existing API keys are never overwritten. Pass `--force` only when you intentionally want to replace an entry.

> **Terminal colors:** `PASS/FAIL/SKIP/WARN`, `ready/needs values/custom`, and error messages are colored when stdout is a TTY. Set `NO_COLOR=1` to disable colors, or `FORCE_COLOR=1` to force colors on non-TTY output. `--json` mode always emits clean JSON without color codes.

### Context Budget (`nebula measure`)

`nebula measure` runs an MCP handshake (`initialize` → `notifications/initialized` → `tools/list`, including `nextCursor` pagination) against each selected server, supports **stdio** and **HTTP/SSE** (`mcp-session-id`), and reports tool counts plus approximate schema tokens (`± chars/4`). Entries with `<UPPER_SNAKE>` placeholders are not executed (`needs-values`). `--bundle` uses the config entry when installed or the template for a preview. `--budget` exits with code **2** when the total estimate exceeds the budget. Secrets are never printed; child processes are always killed on timeout.

```text
Measuring 2 server(s) from ~/.gemini/config/mcp_config.json (timeout 15000ms)...

  Server     Transport  Tools  Approx tokens  Status
  github     stdio      18     4,120          ok
  figma      stdio      -      -              needs-values

Total: 18 tools · ~4,120 tokens (estimated ±, chars/4)
Top tools: github_create_issue (~320), github_list_pull_requests (~280), ...
  figma: needs values <YOUR_FIGMA_API_KEY>
Budget: 20,000 tokens — OK (21% used)
```

### `--json` Mode

All report commands support `--json` (stdout is valid JSON only, errors go to stderr, non-zero exit on failure):

| Command | JSON Shape |
| --- | --- |
| `detect` | `{ clients: [{ id, name, configPath, configExists, detected, format }], detected: [id], envOverride, activeTarget, source }` |
| `list` / `search` | Array of server objects from `catalog.json` (no match = `[]`) |
| `bundles` | Object `{ [bundleName]: { description, servers } }` |
| `skills` | Array of `{ name, description }` |
| `status` | `{ configPath, exists, installed: [{ id, status, placeholders }], summary, placeholders, bundles }` — `status`: `ready` / `needs-values` / `custom` |
| `validate` | `{ ok, summary: { pass, fail, skip, warning }, checks: [{ name, status, message }] }` — `status`: `pass` / `fail` / `skip` / `warn` |
| `diff` | Array `[{ id, status, changedFields?, placeholders? }]` — `status`: `unchanged` / `modified` / `missing-in-template` / `missing-in-config` |
| `update` | `{ configPath, applied, backup, changes: [{ id, changedFields, preserved?, status }], unchanged, notInstalled }` — `status`: `updated` / `would-update` |
| `doctor` | `{ product, version, catalogServers, curatedBundles, bundledSkills, configPath, configExists, tools }` |
| `export` | Envelope `{ client, format, servers, out, content }`; `--all`/`--out-dir` mode returns an array of envelopes (one per client) |
| `measure` | `{ configPath, budget, timeoutMs, totalTools, approxTokens, overBudget, servers: [{ id, transport, source, status, toolCount, schemaChars, approxTokens, tools?, placeholders?, error? }] }` — `status`: `ok` / `needs-values` / `timeout` / `error` |

## MCP Config Locations

| Client / Scope | Default Path |
| --- | --- |
| **Antigravity (Global — CLI default)** | `~/.gemini/config/mcp_config.json` (Windows: `C:\Users\<USER>\.gemini\config\mcp_config.json`) |
| **Environment override** | Set `NEBULA_MCP_CONFIG=/path/to/mcp_config.json` (highest priority, above auto-detect) |
| **Claude Desktop** | macOS: `~/Library/Application Support/Claude/claude_desktop_config.json` · Windows: `%APPDATA%\Claude\claude_desktop_config.json` · Linux: `~/.config/Claude/claude_desktop_config.json` |
| **Claude Code** | User scope: `~/.claude.json` · Project: `.mcp.json` |
| **Cursor** | Global: `~/.cursor/mcp.json` · Project: `.cursor/mcp.json` |
| **VS Code** | Workspace: `.vscode/mcp.json` · User: run *MCP: Open User Configuration* from the Command Palette |
| **Codex** | `~/.codex/config.toml` |

> **Auto-detect & auto-config:** `init`, `install`, `status`, `diff`, `validate`, `update`, `uninstall`, `export`, `measure`, and `doctor` automatically use the detected client config when `--config` is omitted. Use `--client auto` on `init`/`install` to write to every detected client, or `--client <name>` for one client. Client names: `antigravity`, `claude-code`, `claude-desktop`, `claude` (detected Claude Code/Desktop), `cursor`.

> Multi-client export `node bin/cli.js export --all --out-dir <dir>` writes fixed filenames: `claude.json`, `cursor.json`, `vscode.json`, `codex.toml`. Export refuses to overwrite symlinks or write outside the output directory. Claude/Cursor files contain `mcpServers` (Claude Desktop/Codex contents are ready to use; for Claude Code/Cursor merge the entries into the paths above).

> Skills can also target a custom folder with `NEBULA_SKILLS_DIR`. The legacy `AG_MCP_CONFIG` / `AG_SKILLS_DIR` names are still read as fallbacks.

## Recommended Plugins & Skills

Alongside MCP servers, you can install these directly from the **Antigravity Marketplace**:

- **Design & Media:** `canva`, `meshy`, `ui-ux-pro-max`, `unslop`, `antislop`, `taste-skill`, `bang-motion`, `sprite-gen`, `figcraft`, `remotion-dev/skills` *(React/Remotion video animations: `npx skills add remotion-dev/skills`)*
- **Coding & Workflow:** `vibe-coding-workflow`, `ponytail`, `modern-web-guidance-plugin`, `chrome-devtools-plugin`, `flutter`, `android-cli-plugin`, `zapier`
- **Cloud, Backend & AI:** `vercel-plugin`, `supabase`, `firebase`, `cloudflare`, `cloudflare-security-audit`, `railway`, `gemini-api`, `google-antigravity-sdk`, `data-agent-kit-plugin`, `google_maps_platform`
- **Research & Science *(optional)*:** `scientific-literature`, `chemistry`, `genomics`, `structural-biology`, `science-overview`
- **Community Skills & Accelerator Plugins:**
  - `agy-fast` *([INK-Q/agy-fast](https://github.com/INK-Q/agy-fast))* — local Antigravity MCP accelerator plugin (MIT) cutting LLM turns, latency, and token quota via batched search/outline/edits/checks (`npx -y agy-fast install`)
  - `uizze/uizze` *([uizze/uizze](https://github.com/uizze/uizze))* — free open-source UI/UX skills (`npx skills@latest add uizze/uizze`); hosted MCP requires a paid plan, while skills and bundled `/nebula-image-first-ui` run free locally
  - `bang-motion` *([bangtutorial/bang-motion](https://github.com/bangtutorial/bang-motion))* — HTML/GSAP/Three.js motion graphics & explainer MP4 export
  - `remotion-dev/skills` *([remotion-dev/skills](https://github.com/remotion-dev/skills))* — official React/Remotion video skills
  - `@rmyndharis/antigravity-skills` *([rmyndharis/antigravity-skills](https://github.com/rmyndharis/antigravity-skills))* — 307 coding, architecture, UI/UX, DevOps & database skills *(install only what you need alongside this pack, as it does not include video/motion skills)*:
    ```bash
    npx @rmyndharis/antigravity-skills install --bundle core-dev --global
    npx @rmyndharis/antigravity-skills install ui-ux-designer --global
    npx @rmyndharis/antigravity-skills install tailwind-design-system --global
    ```
  - `prompt-optimizer` *(YannJY02)*, `browser-harness` *([browser-use/browser-harness](https://github.com/browser-use/browser-harness))*

## Repository Structure

```text
nebula-mcp-suite/
├─ assets/
│  ├─ banner.svg                      # README hero banner
│  └─ nebula-mark.svg                 # Nebula logo / mark
├─ install.sh                         # One-line installer for Linux/macOS/WSL/Git Bash
├─ install.ps1                        # One-line installer for Windows PowerShell
├─ bin/cli.js                         # Zero-dependency CLI installer (`nebula`)
├─ skills/nebula-motion/SKILL.md      # Animated video & motion graphics agent skill
├─ skills/nebula-image-first-ui/SKILL.md # Image-first UI workflow skill (free local)
├─ skills/nebula-security-audit/SKILL.md # Safe security audit workflow skill (secrets, SAST, config)
├─ tests/cli.test.js                  # Automated CLI tests using `node:test`
├─ tests/measure.test.js              # Automated `nebula measure` tests (stdio/HTTP/SSE/budget)
├─ bundles.json                       # 8 curated MCP bundles by workflow
├─ catalog.json                       # Metadata index for all 45 MCP servers
├─ CATALOG.md                         # Full catalog reference
├─ mcp_config.example.json            # Clean single-source-of-truth config template
├─ SECURITY.md                        # API key & token safety guide
├─ package.json                       # Package metadata & CLI entrypoint (`nebula`)
├─ .gitignore                         # Prevents committing local secret configs
├─ LICENSE                            # MIT License (with original project attribution)
├─ README.md                          # Main guide (Bahasa Indonesia)
└─ README.en.md                       # Main guide (English)
```

## Project Progress

**Current version: `1.3.0` (December 18, 2026)**

- **v1.1.0** ✅ — `init` wizard, `--json` output for report/export commands, separate `validate` semantics, and `NO_COLOR`/`FORCE_COLOR`-friendly terminal output.
- **v1.2.0** ✅ — `update` (preserves API keys/paths), `diff`, and expanded `export` (`--all`, `--out-dir`, VS Code `--inputs`, Codex TOML).
- **v1.3.0 — task 3.1** ✅ — `validate` now checks server/category/bundle count sync in `README.md`, `README.en.md`, `CATALOG.md`, CATALOG id parity with `catalog.json`, and `SKILL.md` frontmatter/folder-name validity; `npm run validate` is available.
- **v1.3.0 — task 3.2** ✅ — catalog expanded to **45 MCP servers** (+`markitdown`, `notion`, `tavily`, `semgrep`, `sentry`, `supabase`) and **8 bundles** (+`docs-knowledge`); all entries are secret-free and pass validation.
- **v1.3.0 — task 3.3** ✅ — added the `/nebula-security-audit` skill (now **3 bundled skills**) with auto-trigger frontmatter, actionable steps, and clear boundaries; all `SKILL.md` files validate.
- **v1.3.0 — task 3.4** ✅ — GitHub Actions (Node 20/22/24 + `npm pack --dry-run` check), `CHANGELOG.md`, `CONTRIBUTING.md`, Issue/PR templates, CLI guard for missing flag values (`--config` with no value, etc.), and infrastructure tests.
- **v1.4.0 — task 4.1** ✅ — `nebula measure` (Context Budget Manager): tool counts + approximate schema tokens via stdio & HTTP/SSE, pagination, placeholder guard, `--bundle`/`--budget`/`--timeout`/`--json`, secret redaction, timeout + child process cleanup.
- **Test status:** 26/26 `node --test` tests passing; `npm run validate` passing (6 pass, 0 fail, 1 skip).

## Credits & License

- **Nebula MCP Suite** is a rebrand and derivative of the MIT-licensed **[AdhaRafi/antigravity-mcp-starter-pack](https://github.com/AdhaRafi/antigravity-mcp-starter-pack)**. The original copyright notice is preserved in [`LICENSE`](./LICENSE).
- Templates, documentation, and CLI code in this repository are licensed under **[MIT](./LICENSE)**.
- All third-party MCP servers, plugins, and skills remain subject to their respective authors' licenses and copyrights.
- *Disclaimer:* This is a community/personal project and is not an official Google repository or an official product of the upstream project.
