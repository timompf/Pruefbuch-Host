#!/bin/sh
# BMA Servicebuch – Server starten (Linux/NAS)
cd "$(dirname "$0")" && exec python3 server.py "$@"
