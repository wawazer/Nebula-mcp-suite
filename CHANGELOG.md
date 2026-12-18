# Changelog

All notable changes to **Nebula MCP Suite** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project adheres to [Semantic Versioning](https://semver.org/).

## [1.3.0] - 2026-12-18

### Added

- **Documentation sync validation (task 3.1):** `validate` (and
  `npm run validate`) now checks server, category, bundle, and skill counts in
  `README.md`, `README.en.md`, and `CATALOG.md` against `catalog.json`,
  `bundles.json`, and `skills/`; checks catalog id parity with `CATALOG.md`;
  and validates `SKILL.md` frontmatter (`name`, `description`) and folder name.
- **Catalog & bundle expansion (task 3.2):** 6 new MCP servers
  (`markitdown`, `notion`, `tavily`, `semgrep`, `sentry`, `supabase`) and the
  `docs-knowledge` bundle — now **45 servers**, **8 bundles**, **2 skills**.
- **`/nebula-security-audit` skill (task 3.3):** safe security audit workflow
  (secret & git history scan, dependency/supply-chain review, SAST via
  `semgrep`, triage via `sentry`, MCP config audit, fix & verify) with
  auto-trigger frontmatter and explicit boundaries. Bundled skills: **3**.
- **Release infrastructure (task 3.4):** GitHub Actions workflow
  (`.github/workflows/ci.yml`) running `node --test` and
  `node bin/cli.js validate --repo-only` on Node 20/22/24 plus an
  `npm pack --dry-run` content check; `CHANGELOG.md`; `CONTRIBUTING.md`;
  Issue templates and Pull Request template.
- **CLI guard for missing flag values:** flags such as `--config`,
  `--bundle`, `--category`, `--skills-dir`, `--client`, `--out`, and
  `--out-dir` now fail with a clear error when no value is provided.
- **Tests:** infrastructure and argument-validation coverage; total
  **21 automated tests**.

## [1.2.0] - 2026-12-17

### Added

- `nebula update` — preview drifted config entries; `--apply` writes updates
  with `.bak` backup while preserving filled values and user keys
  (`--force`, `--bundle`, `--all`, `--json`).
- `nebula diff` — compare target config against the template
  (`unchanged`, `modified`, `missing-in-template`, `missing-in-config`,
  placeholder list, `--json`).
- `export --all`, `export --out-dir`, `export --client <c> --out-dir`, and
  VS Code `--inputs` support; symlink/outside-`out-dir` write guards.
- Client auto-detection (`detect`, `--client auto`) for Antigravity, Claude
  Code, Claude Desktop, and Cursor.
- One-line installers `install.sh` (Linux/macOS/WSL/Git Bash) and
  `install.ps1` (Windows PowerShell), plus `--with-skills` install option.

## [1.1.0] - 2026-12-16

### Added

- `nebula init` interactive wizard (bundle mode or per-category numeric
  picker, optional skill install, summary + confirmation, `--dry-run`,
  `--yes`, safe EOF/non-TTY/Ctrl+C handling).
- `--json` output for all report/export commands (`list`, `search`,
  `bundles`, `skills`, `status`, `validate`, `doctor`, `export`).
- Separate `validate` semantics: always-on repo validation, optional target
  config validation, `--repo-only`, explicit `--config` is strict while a
  broken default config is a warning.
- Terminal color output respecting TTY, `NO_COLOR`, and `FORCE_COLOR`; no ANSI
  in `--json` output.

## [1.0.0] - 2026-12-13

### Added

- Initial Nebula MCP Suite release: curated catalog of 39 MCP servers,
  7 bundles, 2 bundled skills (`nebula-motion`, `nebula-image-first-ui`),
  clean `mcp_config.example.json` template, and zero-dependency CLI
  (`list`, `search`, `bundles`, `skills`, `install`, `uninstall`,
  `install-skill`, `status`, `validate`, `doctor`, `version`).

[1.3.0]: https://github.com/wawazer/Nebula-mcp-suite/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/wawazer/Nebula-mcp-suite/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/wawazer/Nebula-mcp-suite/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/wawazer/Nebula-mcp-suite/releases/tag/v1.0.0
