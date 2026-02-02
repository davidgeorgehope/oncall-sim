#!/bin/bash
# oncall.sh — Stop the incident simulator
# ONLY stops our specific server, nothing else

DIR="$(cd "$(dirname "$0")" && pwd)"
PIDFILE="$DIR/.server.pid"

if [ -f "$PIDFILE" ]; then
    PID=$(cat "$PIDFILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "Stopping oncall-sim (PID $PID)..."
        kill "$PID"
        rm -f "$PIDFILE"
        echo "Stopped."
    else
        echo "PID $PID not running. Cleaning up stale pidfile."
        rm -f "$PIDFILE"
    fi
else
    echo "No pidfile found. oncall-sim doesn't appear to be running."
fi
