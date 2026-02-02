#!/bin/bash
# oncall.sh — Start the incident simulator
# Serves on 127.0.0.1:88 (nginx proxies external traffic)

DIR="$(cd "$(dirname "$0")" && pwd)"
PIDFILE="$DIR/.server.pid"

# Check if already running
if [ -f "$PIDFILE" ]; then
    PID=$(cat "$PIDFILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "oncall-sim already running (PID $PID)"
        exit 0
    else
        rm -f "$PIDFILE"
    fi
fi

echo "Starting oncall-sim on 127.0.0.1:88..."
cd "$DIR"
nohup python3 -m http.server 88 --bind 127.0.0.1 > "$DIR/.server.log" 2>&1 &
echo $! > "$PIDFILE"
echo "Started (PID $(cat $PIDFILE))"
echo "Serving $DIR on http://127.0.0.1:88"
