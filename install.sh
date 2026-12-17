#!/usr/bin/env bash
# Nebula MCP Suite — one-line installer for Linux/macOS (and WSL/Git Bash).
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/wawazer/Nebula-mcp-suite/main/install.sh | bash
#   curl -fsSL .../install.sh | bash -s -- --yes --bundle core-dev --with-skills --client auto
#   ./install.sh [command ...]   (uses the local repo CLI when run from a clone)
set -euo pipefail

REPO="github:wawazer/Nebula-mcp-suite"

err() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

# When piped via `curl | bash`, stdin is the script pipe. Reattach the terminal
# so both the Node.js prerequisite prompt and the interactive wizard work.
if [ ! -t 0 ] && (: </dev/tty) 2>/dev/null; then
  exec </dev/tty
fi

is_debian_like() {
  command -v apt-get >/dev/null 2>&1 || return 1
  [ -r /etc/os-release ] || return 1
  grep -qiE '^(ID|ID_LIKE)=.*(ubuntu|debian)' /etc/os-release
}

install_node_ubuntu() {
  local sudo_cmd=""
  if [ "$(id -u)" -ne 0 ]; then
    command -v sudo >/dev/null 2>&1 || err "sudo tidak ditemukan. Jalankan sebagai root atau install Node.js 20+ secara manual."
    sudo_cmd="sudo"
  fi
  printf 'Memasang Node.js 20 LTS via NodeSource (apt)...\n'
  $sudo_cmd apt-get update
  $sudo_cmd apt-get install -y ca-certificates curl gnupg
  curl -fsSL https://deb.nodesource.com/setup_20.x | $sudo_cmd -E bash -
  $sudo_cmd apt-get install -y nodejs
}

node_major() {
  command -v node >/dev/null 2>&1 || { echo 0; return; }
  node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0
}

NODE_MAJOR="$(node_major)"
if [ "$NODE_MAJOR" -lt 20 ] 2>/dev/null; then
  DETECTED="$(command -v node >/dev/null 2>&1 && node --version 2>/dev/null || echo 'belum terpasang')"
  if is_debian_like; then
    if [ "${NEBULA_INSTALL_NODE:-0}" = "1" ]; then
      install_node_ubuntu
    elif [ -t 0 ]; then
      printf 'Node.js 20+ dibutuhkan (terdeteksi: %s).\n' "$DETECTED"
      printf 'Install Node.js 20 LTS otomatis via apt (NodeSource)? [y/N]: '
      read -r ans
      case "$ans" in
        [yY]|[yY][eE][sS]) install_node_ubuntu ;;
        *) err "Node.js 20+ dibutuhkan. Jalankan di Ubuntu:\n  sudo apt-get update && sudo apt-get install -y curl && curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs" ;;
      esac
    else
      err "Node.js 20+ dibutuhkan (terdeteksi: $DETECTED). Jalankan di Ubuntu:\n  sudo apt-get update && sudo apt-get install -y curl && curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs\nAtau set NEBULA_INSTALL_NODE=1 untuk install otomatis."
    fi
    NODE_MAJOR="$(node_major)"
    [ "$NODE_MAJOR" -ge 20 ] 2>/dev/null || err "Node.js 20+ masih belum terdeteksi setelah instalasi."
  else
    err "Node.js 20+ dibutuhkan (terdeteksi: $DETECTED). Install dulu dari https://nodejs.org lalu jalankan ulang."
  fi
fi

SCRIPT_PATH="${BASH_SOURCE[0]:-}"
SCRIPT_DIR=""
if [ -n "$SCRIPT_PATH" ] && [ -f "$SCRIPT_PATH" ]; then
  SCRIPT_DIR="$(cd -- "$(dirname -- "$SCRIPT_PATH")" >/dev/null 2>&1 && pwd || true)"
fi

args=("$@")
if [ ${#args[@]} -eq 0 ]; then
  if [ ! -t 0 ]; then
    err "Tidak ada terminal interaktif untuk wizard. Jalankan non-interaktif, misalnya: curl ... | bash -s -- --yes --bundle core-dev --with-skills"
  fi
  args=(init)
elif [[ "${args[0]}" == -* ]]; then
  case "${args[0]}" in
    --version|-v|--help|-h) ;;
    *) args=(init "${args[@]}") ;;
  esac
fi

if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/bin/cli.js" ]; then
  exec node "$SCRIPT_DIR/bin/cli.js" "${args[@]}"
fi

command -v npx >/dev/null 2>&1 || err "npx tidak ditemukan. Install npm/Node.js 20+ dulu."
exec npx -y "$REPO" "${args[@]}"
