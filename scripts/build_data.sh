#!/bin/sh
# Rebuild the viewer data from the survey and local caches.
set -eu
cd "$(dirname "$0")/.."
mkdir -p data/raw data/cache data/debug web/public/data
if [ "${REUSE_SURVEY:-0}" != 1 ]; then
  sh scripts/fetch_osm.sh
  sh scripts/fetch_gugik.sh
fi
run_step() {
  uv run --locked python "scripts/$1.py"
}
[ -s data/raw/trees/bos_trees.json ] || run_step fetch_trees
[ -s data/raw/notable.json ] || run_step notable
[ -s data/raw/wikidata.json ] || run_step wikidata
for step in prep voxelize places terrain flood windows window_stats climate phenology zones; do
  echo "Building $step"
  run_step "$step"
done
