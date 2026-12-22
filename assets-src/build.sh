#!/usr/bin/env bash
# Rebuild every GLB (needs Blender 5.x). BLENDER=/path/to/blender bash assets-src/build.sh [groups...]
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; cd "$(dirname "$0")/.."
G="${*:-interior sedan a b c d e}"
for g in $G; do case $g in interior|sedan) s=car;; *) s=props;; esac
  "$B" -b --factory-startup -P assets-src/$s.py -- $g 2>&1 | grep -E 'BUILT|Error|error|Traceback|File "' & done; wait
for f in assets-src/raw/*.glb; do node node_modules/gltfpack/cli.js -i "$f" -o "public/models/$(basename "$f")" -cc -km -kn -kv -vtf -vp 15 >/dev/null || echo "pack fail $f"; done
du -sh public/models
