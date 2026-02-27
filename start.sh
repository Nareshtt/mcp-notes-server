#!/bin/bash
cd "$(dirname "$0")"

echo "Starting Notes HTTP Server..."
node http-server.js &
HTTP_PID=$!

echo "Starting Notes MCP Server (for OpenCode)..."
node server.js &
MCP_PID=$!

echo ""
echo "Notes servers started!"
echo "- HTTP API: http://127.0.0.1:3001"
echo "- Notes location: ~/Documents/voice-notes"
echo ""
echo "PIDs: HTTP=$HTTP_PID, MCP=$MCP_PID"
echo "To stop: kill $HTTP_PID $MCP_PID"
