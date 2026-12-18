#!/bin/sh
# Puts the newest bones-v*.html into website/play/ so the site's PLAY buttons work.
# The copy is not committed (it is 14 MB and changes every version); run this before you upload the site.
set -e
cd "$(dirname "$0")/.."
HTML=$(ls bones-v*.html | sort -V | tail -1)
VER=$(echo "$HTML" | sed 's/^bones-\(v[0-9.]*a\)\.html$/\1/')
mkdir -p website/play
cp "$HTML" website/play/index.html
sed -i "s/>v[0-9.]*a</>$VER</" website/index.html
echo "website ready: $HTML in website/play/, footer says $VER"
