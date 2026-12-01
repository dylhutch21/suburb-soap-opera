#!/bin/sh
# Contact sheet of review stills: sh src/cli/sheet.sh <ep-id> [name]
D="$(dirname "$0")/../../build/$1/stills/${2:-review}"
cd "$D" && ls still_*.png | sort -t_ -k2 -n | head -8 > .list && \
  ffmpeg -loglevel error -y $(sed 's/^/-i /' .list | tr '\n' ' ') -filter_complex "hstack=$(wc -l < .list | tr -d ' '),scale=1800:-1" sheet.jpg && echo "$PWD/sheet.jpg"
