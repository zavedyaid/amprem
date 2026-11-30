#!/usr/bin/env bash
# Backup state panel am (akun, secret token, ledger) — supaya akun tidak hilang.
# Simpan 14 salinan terakhir di .backup/<tanggal-jam>/.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="data"
DST=".backup/$(date +%Y%m%d-%H%M%S)"
[ -d "$SRC" ] || exit 0
mkdir -p "$DST"
# copy semua state (termasuk .secret), jangan pernah menyentuh sumbernya
cp -a "$SRC"/. "$DST"/ 2>/dev/null || true
# simpan hanya 14 backup terbaru
ls -1dt .backup/*/ 2>/dev/null | tail -n +15 | xargs -r rm -rf
echo "backup -> $DST"
