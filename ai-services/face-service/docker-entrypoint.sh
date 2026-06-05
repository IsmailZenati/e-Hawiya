#!/bin/sh
set -e

# InsightFace downloads models into ~/.insightface by default.
# Named volumes mount as root:root, so fix ownership before running as appuser.
mkdir -p /home/appuser/.insightface
chown -R appuser:appuser /home/appuser/.insightface

exec runuser -u appuser -- "$@"

