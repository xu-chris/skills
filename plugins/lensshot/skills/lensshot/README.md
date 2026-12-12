# Lensshot

Angled product shots of a UI through a simulated wide-aperture lens: one element in focus, the rest falling off into depth-of-field blur and a light vignette. Stills at any resolution, or frame-exact slow-motion clips. Works on a live app, a faux UI, a Stageshow stage or a plain screenshot.

![A lifted popover in focus](examples/gold/guard-rise.jpg)

```sh
npm install
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --at 0.46,0.42 --gate
node scripts/roll.mjs 'examples/tideway/index.html?play=1' --focus '[data-lens=guard]' --from-load --speed 0.5
node scripts/direct.mjs examples/tideway/index.html --story reveal --focus '[data-lens=guard]' --for ig-reel,li-video --audience feed
node scripts/lab.mjs examples/tideway/index.html   # the lens lab: find a shot by hand in the browser
node scripts/selftest.mjs
```

Needs Node 18+, an installed Chrome (or Chromium/Edge), and `ffmpeg` for clips. Nothing else: the lens is a WebGL2 shader run in the same browser that takes the capture.

`SKILL.md` is the guide an agent follows; `references/` goes deeper on the look, sources, motion and checking a shot. `scripts/`: `shoot.mjs` (stills), `roll.mjs` (clips), `lens.mjs` (the shader), `optics.mjs` (camera math and the gate), `source.mjs` (capture and measurement), `clock.mjs` (the held page clock), `args.mjs`, `browser.mjs`, `selftest.mjs`.

MIT. See `NOTICE.md` for credits.
