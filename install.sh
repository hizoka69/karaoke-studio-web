#!/usr/bin/env bash
# Instalador oficial de Kantora by Hizoka para Linux (x86_64)
# Uso:
#   curl -fsSL https://kantorasing.com/install.sh | bash
# Opciones:
#   curl -fsSL https://kantorasing.com/install.sh | bash -s -- --appimage
#   curl -fsSL https://kantorasing.com/install.sh | bash -s -- --deb
#   curl -fsSL https://kantorasing.com/install.sh | bash -s -- --uninstall

set -euo pipefail

REPO="hizoka69/karaoke-studio"
API_URL="https://api.github.com/repos/${REPO}/releases?per_page=20"
ICON_URL="https://kantorasing.com/assets/icon.png"

APP_DIR="${HOME}/.local/share/kantora"
BIN_DIR="${HOME}/.local/bin"
DESKTOP_DIR="${HOME}/.local/share/applications"
ICON_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"

MODE="auto"
ACTION="install"

if [ -t 1 ]; then
  C_RESET='\033[0m'
  C_BOLD='\033[1m'
  C_CYAN='\033[0;36m'
  C_GREEN='\033[0;32m'
  C_YELLOW='\033[0;33m'
  C_RED='\033[0;31m'
else
  C_RESET='' C_BOLD='' C_CYAN='' C_GREEN='' C_YELLOW='' C_RED=''
fi

info() { printf "%b[Kantora]%b %s\n" "$C_CYAN$C_BOLD" "$C_RESET" "$1"; }
ok()   { printf "%b[Kantora]%b %s\n" "$C_GREEN$C_BOLD" "$C_RESET" "$1"; }
warn() { printf "%b[Kantora]%b %s\n" "$C_YELLOW$C_BOLD" "$C_RESET" "$1"; }
err()  { printf "%b[Kantora]%b %s\n" "$C_RED$C_BOLD" "$C_RESET" "$1" >&2; }

usage() {
  cat <<'EOF'
Instalador oficial de Kantora para Linux (x86_64)

Uso:
  curl -fsSL https://kantorasing.com/install.sh | bash
  curl -fsSL https://kantorasing.com/install.sh | bash -s -- [OPCION]

Opciones:
  --deb        Forzar instalacion mediante paquete .deb (Ubuntu/Debian/Mint/Pop!_OS)
  --appimage   Instalar AppImage universal en tu usuario (sin root, cualquier distro)
  --uninstall  Desinstalar Kantora (conserva tu cache/ajustes en ~/.config/kantora)
  -h, --help   Mostrar esta ayuda
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --deb)       MODE="deb" ;;
    --appimage)  MODE="appimage" ;;
    --uninstall) ACTION="uninstall" ;;
    -h|--help)   usage; exit 0 ;;
    *)           err "Opcion desconocida: $1"; usage; exit 1 ;;
  esac
  shift
done

run_sudo() {
  if [ "${EUID:-$(id -u)}" -eq 0 ]; then
    "$@"
  elif [ -r /dev/tty ]; then
    sudo "$@" < /dev/tty
  else
    sudo -n "$@"
  fi
}

do_uninstall() {
  local removed=0
  if command -v dpkg >/dev/null 2>&1 && dpkg -s kantora >/dev/null 2>&1; then
    info "Desinstalando paquete .deb de Kantora..."
    run_sudo apt-get remove -y kantora
    removed=1
  fi
  if [ -e "${APP_DIR}/Kantora.AppImage" ] || [ -e "${BIN_DIR}/kantora" ] || [ -e "${DESKTOP_DIR}/kantora.desktop" ]; then
    info "Eliminando instalacion local (AppImage)..."
    rm -rf "${APP_DIR}"
    rm -f "${BIN_DIR}/kantora" "${DESKTOP_DIR}/kantora.desktop" "${ICON_DIR}/kantora.png"
    command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "${DESKTOP_DIR}" >/dev/null 2>&1 || true
    removed=1
  fi
  if [ "$removed" -eq 1 ]; then
    ok "Kantora fue desinstalado."
    info "Si tambien deseas borrar modelos y cache de IA: rm -rf ~/.config/kantora"
  else
    warn "No se encontro una instalacion activa de Kantora."
  fi
  exit 0
}

if [ "$ACTION" = "uninstall" ]; then
  do_uninstall
fi

OS="$(uname -s)"
ARCH="$(uname -m)"
if [ "$OS" != "Linux" ]; then
  err "Este instalador es solo para Linux (detectado: ${OS})."
  err "Descarga la version de tu sistema en https://kantorasing.com/#descargas"
  exit 1
fi

if [ "$ARCH" != "x86_64" ] && [ "$ARCH" != "amd64" ]; then
  err "Arquitectura no soportada todavia: ${ARCH} (se requiere Linux x86_64 de 64 bits)."
  exit 1
fi

fetch_stdout() {
  local url="$1"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL -H "Accept: application/vnd.github+json" -H "User-Agent: Kantora-Linux-Installer" "$url"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- --header="Accept: application/vnd.github+json" --header="User-Agent: Kantora-Linux-Installer" "$url"
  else
    err "Se necesita 'curl' o 'wget' para descargar Kantora."
    exit 1
  fi
}

download_to() {
  local url="$1"
  local dest="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --progress-bar -o "$dest" "$url"
  else
    wget --show-progress -qO "$dest" "$url"
  fi
}

info "Consultando la ultima version oficial de Kantora para Linux..."
RELEASES_JSON="$(fetch_stdout "$API_URL")"

TAG=""
DEB_URL=""
APPIMAGE_URL=""

if command -v python3 >/dev/null 2>&1; then
  PARSED="$(printf '%s' "$RELEASES_JSON" | python3 -c '
import json, re, sys
data = json.load(sys.stdin)
for rel in data:
    if not isinstance(rel, dict) or rel.get("draft") or rel.get("prerelease"):
        continue
    tag = str(rel.get("tag_name") or "")
    assets = rel.get("assets") or []
    is_linux = bool(re.match(r"^linux-v", tag, re.I)) or any(
        re.search(r"\.(AppImage|deb)$", str(a.get("name") or ""), re.I) for a in assets
    )
    if not is_linux:
        continue
    deb = next((a.get("browser_download_url", "") for a in assets if str(a.get("name", "")).lower().endswith(".deb")), "")
    appimg = next((a.get("browser_download_url", "") for a in assets if str(a.get("name", "")).lower().endswith(".appimage")), "")
    if deb or appimg:
        print(tag)
        print(deb)
        print(appimg)
        break
')"
  TAG="$(printf '%s\n' "$PARSED" | sed -n '1p')"
  DEB_URL="$(printf '%s\n' "$PARSED" | sed -n '2p')"
  APPIMAGE_URL="$(printf '%s\n' "$PARSED" | sed -n '3p')"
else
  DEB_URL="$(printf '%s' "$RELEASES_JSON" | grep -oE 'https://github\.com/[^"]+\.deb' | head -n 1 || true)"
  APPIMAGE_URL="$(printf '%s' "$RELEASES_JSON" | grep -oE 'https://github\.com/[^"]+\.AppImage' | head -n 1 || true)"
  TAG="$(printf '%s' "${DEB_URL:-$APPIMAGE_URL}" | sed -nE 's|.*/download/([^/]+)/.*|\1|p')"
fi

if [ -z "$DEB_URL" ] && [ -z "$APPIMAGE_URL" ]; then
  err "No se encontraron instaladores de Linux publicados en GitHub Releases."
  err "Revisa manualmente en https://kantorasing.com/downloads/"
  exit 1
fi

VERSION_LABEL="${TAG:-ultima}"
info "Version encontrada: ${VERSION_LABEL}"

if [ "$MODE" = "auto" ]; then
  if [ -n "$DEB_URL" ] && command -v apt-get >/dev/null 2>&1 && command -v dpkg >/dev/null 2>&1; then
    if [ "${EUID:-$(id -u)}" -eq 0 ] || (command -v sudo >/dev/null 2>&1 && (sudo -n true 2>/dev/null || [ -r /dev/tty ])); then
      MODE="deb"
    else
      MODE="appimage"
    fi
  else
    MODE="appimage"
  fi
fi

TMP_DIR="$(mktemp -d /tmp/kantora-install.XXXXXX)"
trap 'rm -rf "$TMP_DIR"' EXIT

if [ "$MODE" = "deb" ]; then
  if [ -z "$DEB_URL" ]; then
    err "Esta version no incluye paquete .deb. Usa --appimage."
    exit 1
  fi
  DEB_FILE="${TMP_DIR}/kantora.deb"
  info "Descargando paquete oficial .deb (Ubuntu / Debian / Mint / Pop!_OS)..."
  download_to "$DEB_URL" "$DEB_FILE"

  info "Instalando Kantora con apt (puede pedir tu contrasena de sudo)..."
  if ! run_sudo apt-get install -y "$DEB_FILE"; then
    warn "apt-get devolvio un error; intentando con dpkg + reparacion de dependencias..."
    run_sudo dpkg -i "$DEB_FILE" || true
    run_sudo apt-get install -f -y
  fi

  ok "Kantora ${VERSION_LABEL} instalado correctamente (.deb)."
  printf "\n"
  info "Abre 'Kantora' desde tu menu de aplicaciones o ejecuta: kantora"
  info "En el primer inicio, el asistente instalara Python 3.12, PyTorch (CUDA/CPU), Demucs, faster-whisper y FFmpeg automaticamente."
  exit 0
fi

if [ -z "$APPIMAGE_URL" ]; then
  err "Esta version no incluye AppImage. Usa --deb."
  exit 1
fi

mkdir -p "$APP_DIR" "$BIN_DIR" "$DESKTOP_DIR" "$ICON_DIR"

APP_DEST="${APP_DIR}/Kantora.AppImage"
APP_TMP="${TMP_DIR}/Kantora.AppImage"

info "Descargando Kantora AppImage universal (${VERSION_LABEL})..."
download_to "$APPIMAGE_URL" "$APP_TMP"
chmod 755 "$APP_TMP"
mv -f "$APP_TMP" "$APP_DEST"

info "Instalando icono y acceso directo en tu menu de aplicaciones..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL -o "${ICON_DIR}/kantora.png" "$ICON_URL" >/dev/null 2>&1 || true
elif command -v wget >/dev/null 2>&1; then
  wget -qO "${ICON_DIR}/kantora.png" "$ICON_URL" >/dev/null 2>&1 || true
fi

cat > "${BIN_DIR}/kantora" <<'EOF'
#!/usr/bin/env sh
APP="$HOME/.local/share/kantora/Kantora.AppImage"
if [ ! -x "$APP" ]; then
  echo "Kantora no esta instalado en $APP" >&2
  exit 1
fi
# Si la distro no tiene FUSE2 (ej. Ubuntu 24.04+), ejecutar sin depender de libfuse2
if [ ! -e /dev/fuse ] || (
  ! ldconfig -p 2>/dev/null | grep -q 'libfuse\.so\.2' &&
  [ ! -f /usr/lib/libfuse.so.2 ] &&
  [ ! -f /usr/lib64/libfuse.so.2 ] &&
  [ ! -f /usr/lib/x86_64-linux-gnu/libfuse.so.2 ]
); then
  export APPIMAGE_EXTRACT_AND_RUN=1
fi
exec "$APP" "$@"
EOF
chmod 755 "${BIN_DIR}/kantora"

ICON_VALUE="audio-x-generic"
if [ -s "${ICON_DIR}/kantora.png" ]; then
  ICON_VALUE="${ICON_DIR}/kantora.png"
fi

cat > "${DESKTOP_DIR}/kantora.desktop" <<EOF
[Desktop Entry]
Name=Kantora
Comment=Karaoke con IA 100% local (Demucs + faster-whisper)
Exec=${BIN_DIR}/kantora %U
Icon=${ICON_VALUE}
Terminal=false
Type=Application
Categories=AudioVideo;Music;Player;
StartupNotify=true
StartupWMClass=kantora
EOF

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DESKTOP_DIR" >/dev/null 2>&1 || true

ok "Kantora ${VERSION_LABEL} instalado en ${APP_DEST}"
printf "\n"
case ":${PATH}:" in
  *":${BIN_DIR}:"*)
    info "Abre 'Kantora' desde tu menu de aplicaciones o ejecuta: kantora"
    ;;
  *)
    info "Abre 'Kantora' desde tu menu de aplicaciones o ejecuta: ${BIN_DIR}/kantora"
    ;;
esac
info "En el primer inicio, el asistente configurara Python 3.12, PyTorch (CUDA/CPU), Demucs, faster-whisper y FFmpeg automaticamente."
