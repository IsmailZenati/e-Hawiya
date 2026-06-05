#!/bin/sh
set -e

# DeepFace downloads weights under ~/.deepface (and sometimes uses ~/.keras / ~/.cache).
# Named volumes mount as root:root, so fix ownership before running as appuser.
mkdir -p /home/appuser/.deepface /home/appuser/.keras /home/appuser/.cache
chown -R appuser:appuser /home/appuser/.deepface /home/appuser/.keras /home/appuser/.cache

exec runuser -u appuser -- "$@"

