#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
while lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done
python3 -m http.server "$PORT" --bind 127.0.0.1 &
PID=$!
URL="http://127.0.0.1:${PORT}/"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sf -o /dev/null "$URL"; then
    break
  fi
  sleep 0.2
done
open "$URL"
wait $PID
