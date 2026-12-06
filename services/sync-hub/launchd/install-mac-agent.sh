#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_PATH="$(cd "$SCRIPT_DIR/.." && pwd)/server.mjs"
NODE_BIN="$(command -v node)"
PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_PATH="$PLIST_DIR/com.tryplover.sync-hub.plist"
LOG_PATH="$HOME/.plover/sync-hub.log"
UID_NUM="$(id -u)"

if [ "${1:-}" = "--uninstall" ]; then
  launchctl bootout "gui/$UID_NUM/com.tryplover.sync-hub" 2>/dev/null || true
  rm -f "$PLIST_PATH"
  echo "Uninstalled com.tryplover.sync-hub"
  exit 0
fi

mkdir -p "$PLIST_DIR" "$HOME/.plover"

cat > "$PLIST_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.tryplover.sync-hub</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE_BIN</string>
    <string>$SERVER_PATH</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PLOVER_SYNC_HOST</key>
    <string>0.0.0.0</string>
    <key>PLOVER_SYNC_PORT</key>
    <string>47821</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$LOG_PATH</string>
  <key>StandardErrorPath</key>
  <string>$LOG_PATH</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$UID_NUM/com.tryplover.sync-hub" 2>/dev/null || true
launchctl bootstrap "gui/$UID_NUM" "$PLIST_PATH"
launchctl kickstart -k "gui/$UID_NUM/com.tryplover.sync-hub"
sleep 1
curl -fsS http://127.0.0.1:47821/v1/health
echo ""
echo "Installed and started com.tryplover.sync-hub (logs: $LOG_PATH)"
