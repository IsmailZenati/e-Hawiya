#!/bin/sh
set -e
# Named volumes mount as root:root; EasyOCR must write under ~/.EasyOCR as appuser.
mkdir -p /home/appuser/.EasyOCR
chown -R appuser:appuser /home/appuser/.EasyOCR
exec runuser -u appuser -- "$@"