---
name: nebula-security-audit
description: >-
  Use this skill when the user asks for a security review, secret scan,
  dependency or supply-chain audit, static analysis (SAST), vulnerability
  triage, or pre-release hardening of a codebase, git history, or MCP client
  configuration.
---

# Nebula Security Audit — Safe Review & Hardening Workflow

Audit secrets, dependencies, code patterns, and MCP configuration, then
triage findings by real impact and verify fixes. Report-only by default;
apply changes only when the user asks. Bundled with **Nebula MCP Suite**.

## 1. Scope & Safety Rules

1. Confirm the target: repository path, branch, and whether git history and
   dependencies are in scope. Stay inside that scope.
2. Default to read-only inspection. Ask before installing scanners, running
   builds, or modifying files.
3. Never print, paste, or commit a secret value. Report only the file, line
   (or commit), credential type, and a masked hint (for example, first 4
   characters + `…`). Do not echo full environment variables or config files
   that may contain credentials.
4. Never run live exploitation, credential stuffing, or attacks against
   third-party systems. Proof-of-concept belongs in local tests only.
5. Do not rewrite shared git history (force-push, filter-repo) without
   explicit approval from the user — rotation comes first, cleanup second.

## 2. Secret & History Scan

- Use the **`filesystem`** and **`git`** MCP servers (or local read-only
  commands) to inspect tracked files and `.gitignore` coverage.
- Flag: private key blocks, cloud access keys, provider-issued tokens
  (long random strings with known prefixes), hardcoded passwords or bearer
  headers, `.env*`, `*.pem`, `*.key`, `*.bak`, `dbhub.toml`, and local
  `mcp_config.json` files that were committed by mistake.
- Search history (`git log -p`, `git log -S`) for the same classes of
  credential. Report commit hashes, never the values.
- For each confirmed secret, the order of response is:
  1. **Rotate/revoke** the credential at the provider.
  2. Remove it from working tree and add a `.gitignore` rule.
  3. Purge from history only if the user approves and backups exist.
- Placeholder tokens written as `<UPPER_SNAKE_CASE>` are intentional and
  should be reported as "needs value", not as leaks.

## 3. Dependency & Supply-Chain Review

- Read manifests and lockfiles: `package.json` + lockfile, `requirements*.txt`
  / `pyproject.toml`, `go.mod`, `Cargo.toml`, and Dockerfiles if present.
- Check for: unpinned or very old versions, deprecated packages, install
  scripts from untrusted sources, typosquat-like names, and packages that do
  not match the project's stated purpose.
- If the user allows command execution, prefer official auditors
  (`npm audit --omit=dev`, `pip-audit`, `osv-scanner`) over guessing.
- Verify current versions and advisories with the **`fetch`** MCP server or
  **`context7`** for library docs; do not invent CVE numbers or severity.
  If offline, list the check as pending instead of guessing.

## 4. Static Analysis (SAST)

- With the **`semgrep`** MCP server, run the rulesets that match the stack
  (for example auto, OWASP Top Ten, or framework-specific rules). Start small
  and broaden if the scan is clean.
- For each finding, open the referenced file, trace whether user input
  reaches the sink, and classify it as confirmed, likely false positive, or
  needs runtime context. Do not trust rule severity blindly.
- Typical high-value targets: SQL/command injection, path traversal,
  SSRF, insecure deserialization, permissive CORS, missing auth checks,
  template injection, unsafe redirects, and weak crypto/hashing.
- Map confirmed findings to OWASP Top 10 / CWE identifiers.

## 5. Runtime Issues (Optional)

- Use the **`sentry`** MCP server when the project already uses Sentry:
  pull the highest-frequency or highest-impact unresolved issues first,
  group duplicates, and inspect stack traces for root cause.
- Separate real defects from noise (expected validation errors, bots, or
  malformed requests). Never expose tokens or user PII found in event data.

## 6. MCP Configuration Audit (Nebula)

When the repository is a Nebula MCP Suite workspace or the user's MCP client
is in scope:

- Run `node bin/cli.js validate` (strict repo checks) and `node bin/cli.js
  status` to list installed servers, remaining placeholders, and bundle
  coverage.
- Run `node bin/cli.js diff` when the local config may have drifted from
  `mcp_config.example.json`.
- Confirm `mcp_config.example.json` contains no real credentials or personal
  absolute paths, and that `.gitignore` blocks `mcp_config.json`, `*.bak`,
  `.env*`, secrets, and `dbhub.toml`.
- Check least privilege: `filesystem` roots should be as narrow as practical,
  remote HTTP servers should use auth headers/OAuth rather than embedded
  keys, and placeholder values must be replaced before a server is enabled.
- Run `node --test` and `npm run validate` after any repo change.

## 7. Triage & Severity

Rank every finding so the user knows what to fix first:

| Severity | Criteria | Typical Examples |
| --- | --- | --- |
| Critical | Exploitable remotely or exposes live production credentials | Committed cloud key, auth bypass |
| High | Clear path to data loss, privilege escalation, or secret leakage | SQL injection, command injection, SSRF to metadata |
| Medium | Requires special conditions or leaks limited data | Stored XSS behind auth, permissive CORS on sensitive API |
| Low / Info | Hardening, hygiene, or defense-in-depth | Missing security headers, outdated non-vulnerable version |

Deduplicate findings, merge duplicates into one entry, and include exact
location, evidence (masked), impact, and a concrete fix for each.

## 8. Fix & Verify

- Apply the smallest safe patch that fixes the root cause, not just the
  symptom. Prefer parameterized queries, allowlists, and framework helpers.
- Add or update a regression test when practical.
- Re-run the relevant scanner, `node --test`, and `npm run validate`.
- Confirm secrets are rotated before declaring a leak resolved.

## 9. Report Template

```markdown
## Security Audit — <target> (<date>)

**Scope:** <repo/branch/paths> · **Mode:** read-only / fixes applied

| ID | Severity | Location | Issue (masked) | Status |
| --- | --- | --- | --- | --- |
| SEC-1 | High | src/api.js:42 | ... | Open |

### Findings
- **SEC-1 (High) — <title>**
  - Location: ...
  - Evidence: ... (masked)
  - Impact: ...
  - Fix: ...
  - Verification: ...

### Checked & Clean
- Secret scan: ...
- Dependencies: ...
- SAST rulesets run: ...

### Next Steps
1. Rotate ... / patch ... / enable ...
```

## Boundaries

- No live exploitation or destructive operations without explicit approval.
- No secret values in reports, commits, issues, or chat output.
- No invented CVEs, CVSS scores, or scanner output — mark unknowns as
  "not verified" instead.
- Stop and ask when scope, authorization, or credential handling is unclear.
