#!/bin/sh
# Crée dist/signatures-owa-<version>.zip à envoyer sur le Chrome Web Store.
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./extension/manifest.json').version")
mkdir -p dist
rm -f "dist/signatures-owa-$VERSION.zip"
(cd extension && zip -qr "../dist/signatures-owa-$VERSION.zip" . -x '.*')
echo "dist/signatures-owa-$VERSION.zip"
