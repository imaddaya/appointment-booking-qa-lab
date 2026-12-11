#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then printf 'DEMO_PASSWORD=SlotDesk-%s\n' "$(openssl rand -hex 12)" > .env; chmod 600 .env; fi
echo 'Local .env ready. Read DEMO_PASSWORD there to sign in; do not commit it.'
