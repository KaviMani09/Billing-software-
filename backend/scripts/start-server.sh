#!/bin/bash

echo "========================================"
echo "Starting PHP Backend Server"
echo "========================================"
echo ""
echo "Server will start on: http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop the server"
echo "========================================"
echo ""

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DOC_ROOT="$SCRIPT_DIR/../public"

cd "$SCRIPT_DIR"
php -S 0.0.0.0:8000 -t "$DOC_ROOT"

