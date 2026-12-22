#!/bin/sh
# tools/solo.sh <command...>: runs a heavy command (browser test, long simulation) when one of 3 slots is free, so that the machine stays usable
# and measurements mean something. SLOTS=1 waits until nothing else holds a slot 1 (for timing). Slots of dead processes are freed.
dir="${TMPDIR:-/tmp}/aeon-slots"; mkdir -p "$dir"; n=${SLOTS:-3}; mine=""
free() { [ -n "$mine" ] && rm -f "$mine/pid" && rmdir "$mine" 2>/dev/null; mine=""; }
trap free EXIT; trap 'exit 130' INT TERM
while [ -z "$mine" ]; do
  i=1; while [ $i -le "$n" ]; do s="$dir/$i"
    if mkdir "$s" 2>/dev/null; then echo $$ > "$s/pid"; mine="$s"; break; fi
    p=$(cat "$s/pid" 2>/dev/null || true); if [ -n "$p" ] && ! kill -0 "$p" 2>/dev/null; then rm -f "$s/pid"; rmdir "$s" 2>/dev/null; continue; fi
    i=$((i + 1)); done
  [ -z "$mine" ] && sleep 2
done
nice -n 10 "$@"
