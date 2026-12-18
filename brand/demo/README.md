# The wizard's recording (`brand/demo.gif`)

A real run of `create-rawasi`, replayed in xterm.js and turned into a GIF: re-record it when the
wizard's questions change.

```bash
# 1. Record (the answers typed by the script; the timings kept)
mkdir -p /tmp/rec && cd /tmp/rec
(sleep 2.5; printf acme; sleep .6; printf '\r'; sleep 1; printf Acme; sleep .6; printf '\r'
 for i in 1 2 3 4; do sleep 1.2; printf '\r'; done; sleep 1.2; printf '\033[D\r'
 sleep 1.2; printf '\033[D\r'; sleep 4) |
  TERM=xterm-256color script -q -T timing -c "stty cols 92 rows 34; FORCE_COLOR=1 npm create rawasi@latest" typescript
# Replace the first administrator's password in `typescript` with as many `*` (same length).

# 2. Replay and capture the frames (Playwright and @xterm/xterm, next to these two files)
npm i --no-save @xterm/xterm@5 playwright && npx playwright install chromium
node render.mjs /tmp/rec/typescript /tmp/rec/timing frames

# 3. The GIF
F="scale=trunc(iw*0.8/2)*2:-2:flags=lanczos"
ffmpeg -framerate 10 -i frames/f%04d.png -vf "$F,palettegen=max_colors=128" pal.png
ffmpeg -framerate 10 -i frames/f%04d.png -i pal.png \
  -lavfi "[0]$F[x];[x][1]paletteuse=dither=none:diff_mode=rectangle" -loop 0 ../demo.gif
```

`render.mjs` shortens long waits to 0.9 s and plays a spinner six times faster, so an install
takes two seconds of the GIF.
