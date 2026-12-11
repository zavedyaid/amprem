#!/usr/bin/env bash
# Panel am versi NestJS (port 3400).
# AM_SHOW_PANEL_ESTIMATE=on -> "masa aktif" menampilkan hitungan panel, bukan tanggal asli Alight.
set -euo pipefail
cd "$(dirname "$0")"
export AM_SHOW_PANEL_ESTIMATE=on
exec node dist/main.js
