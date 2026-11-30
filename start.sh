#!/usr/bin/env bash
# Panel am — default dipakai tunnel (lihat skill am-neo-activator).
# AM_SHOW_PANEL_ESTIMATE=on  -> "masa aktif" menampilkan hitungan panel (hari ini + 1 tahun).
# Hapus/ubah baris itu kalau mau menampilkan tanggal asli dari Alight (3 Juli 2027).
set -euo pipefail
cd "$(dirname "$0")"
export AM_SHOW_PANEL_ESTIMATE=on

exec node server.js
