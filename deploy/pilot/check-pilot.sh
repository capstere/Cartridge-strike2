#!/bin/sh
set -eu
# Deadline survives reboots. An expired or deliberately rolled back pilot is idle.
failed=0
until_file=/etc/cartridge-strike2-pilot/until
if [ ! -s /etc/cartridge-strike2-pilot/public-origin ]; then
  [ -f "$until_file" ] && [ "$(date +%s)" -lt "$(cat "$until_file")" ] || exit 0
  if ! test -s /run/cartridge-strike2-tunnel/origin; then
    echo "Temporary tunnel origin is missing" >&2
    failed=1
  fi
fi

probe() {
  code=$(/usr/bin/curl --noproxy '*' -sS --max-time 5 -o /dev/null -w '%{http_code}' "$2") || code=000
  printf '%s HTTP %s\n' "$1" "$code"
  [ "$code" = 200 ]
}

probe 'Authority /health' http://127.0.0.1:2568/health || failed=1
probe 'Tunnel /ready' http://127.0.0.1:20246/ready || failed=1
exit "$failed"
