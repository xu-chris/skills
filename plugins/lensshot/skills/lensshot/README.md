# Lensshot

Angled product shots of a UI through a simulated wide-aperture lens: one element in focus, the rest falling off into depth-of-field blur and a light vignette. Stills at any resolution, or frame-exact slow-motion clips. Works on a live app, a faux UI, a Stageshow stage or a plain screenshot.

The lens is a thin lens on a 36mm sensor: a focal length, an f-stop and a distance decide the depth of field, as on a camera. Popovers and menus are raised above the surface as layers of their own, over the page captured without them.

![A lifted popover in focus](examples/gold/guard-rise.jpg)

```sh
npm install
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --at 0.46,0.42 --gate
node scripts/roll.mjs 'examples/tideway/index.html?play=1' --focus '[data-lens=guard]' --from-load --speed 0.5
node scripts/direct.mjs examples/tideway/index.html --story reveal --focus '[data-lens=guard]' --for ig-reel,li-video --audience feed
node scripts/lab.mjs examples/tideway/index.html   # the lens lab: find a shot or a move by hand in the browser
node scripts/selftest.mjs
```

Needs Node 18+, an installed Chrome (or Chromium/Edge), and `ffmpeg` for clips. Nothing else: the lens is a WebGL2 shader run in the same browser that takes the capture.

## The lens lab

`lab.mjs` captures a page or an image flat and opens one self-contained page with it under the same camera. Turn the angle, set focal length, f-stop and zoom, click to focus, drag the surface under the lens or a camera in the three views. A timeline holds a start and an end keyframe, each with every slider's value, and plays the move between them; a Motion blur switch previews an open shutter. The Copy button holds the flags that take what is on screen: run them on `shoot.mjs` for a still, or on `roll.mjs` for a move, with the same source.

```sh
node scripts/roll.mjs examples/tideway/index.html --viewport 1600x1000 --tilt 32 --pan 34 --spin -18 --distance 1890 --zoom 2.2 --focus-at 800,500 --f-stop 4 \
  --end-focus-at 500,300 --end-at 0.3,0.4 --end-pan 20 --seconds 4 --shutter 180
```

`--end-*` is the last keyframe of a move whose first is the shot's own framing; `--shutter` is the shutter angle for motion blur (off by default, and several times slower to render).

`SKILL.md` is the guide an agent follows; `references/` goes deeper on the look, sources, motion and checking a shot. `scripts/`: `shoot.mjs` (stills), `roll.mjs` (clips), `direct.mjs` (plans a shot from a story), `lab.mjs` (the lens lab), `move.mjs` (camera moves), `lens.mjs` (the shader), `optics.mjs` (camera math and the gate), `source.mjs` (capture and measurement), `clock.mjs` (the held page clock), `args.mjs`, `browser.mjs`, `selftest.mjs`.

MIT. See `NOTICE.md` for credits.
