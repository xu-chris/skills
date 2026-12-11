---
name: lensshot
description: Turn a UI into an angled product shot through a simulated wide-aperture lens, as a hi-res still or a slow-motion clip. The interface is tilted in 3D space, one element is in focus (lifted off the surface when it is a popover or menu), everything else falls off into depth-of-field blur, soft corners and a vignette, the way polished marketing sites stage a single feature. Works on a real app or site (URL, signed-in if needed), a faux UI (plain HTML or a Stageshow stage), or an existing screenshot. Use whenever someone wants an angled, tilted, isometric or perspective screenshot, a "lens blur" or "depth of field" or "bokeh" product image, a close-up that puts one UI feature in focus, a hero or changelog image in the style of Linear's product shots, or a slow-motion, shallow-focus video of an interface or of a Stageshow animation, even if they only say "make this screenshot look premium".
metadata:
  version: 0.1.0
---

# Lensshot

A product shot of one thing in a UI: the interface lies tilted in space, a lens with a wide aperture is focused on one element, and the rest dissolves with distance. The viewer knows what they are looking at before they read a word, because only one thing can be read.

The shot is rendered, not faked with a flat filter. A WebGL shader projects the capture onto a plane, sizes a circle of confusion per pixel from its depth by the thin-lens formula (so the near side blurs faster than the far side, as through glass), and gathers a lens-shaped disc there. The scripts do it; this file is how to point the camera.

## The one idea

**One subject, in focus, with enough of its surroundings to say where it lives; depth does the rest.**

Five ways it fails:

- **No subject.** A tilted screenshot with a blur on it. Nothing was chosen, so the eye lands on whatever is brightest. Pick the one element the shot is about before picking an angle.
- **Orphaned.** The subject is sharp and everything that explains it is mush: a popover with no visible button it came from, a row with no column to tell what its values are. Keep the context that makes it make sense (`--with`), or move the focus to include it.
- **Soft where it matters.** The subject's own ends blur, or the capture was too small and the "sharp" part is upscaled. The gate prints `soft subject:` and `soft source:`; both have a one-flag fix.
- **Adrift.** Half the frame is empty ground past the UI's edge, with the UI floating in it like a card. A product shot is a close-up: the UI runs off the frame on most sides (`ground:`).
- **Costume.** Blur, tilt, vignette and grain all turned up until it reads as an effect. The reference look is restrained: a light vignette, blur that is only obvious far from the subject, a surface that still looks like the product.

The fix is nearly always framing, not more effect: closer, the subject off-center toward where the UI is fullest, its context inside the focus area, and the lens left near its defaults.

## What it does

| Part | What it is | Flags |
|---|---|---|
| Angle | The UI plane turned in 3D: tipped back, spun in its own plane, turned sideways, seen through a perspective lens | `--look`, `--tilt`, `--spin`, `--pan`, `--distance` |
| Framing | How large the UI is at the subject, and where the subject sits in the frame | `--zoom`, `--at`, `--size`, `--scale` |
| Focus | The element (or point) the lens is focused on | `--focus`, `--focus-text`, `--focus-at`, `--rect` |
| Depth | A popover or menu stays where the page drew it and gets a broad, dark, soft shadow: that shadow is the depth. Raising it off the surface is optional and small | `--shadow`, `--shadow-spread`, `--lift`, `--layer` |
| Focus area | An oval in the frame over the subject. Inside it everything is sharp; the subject's own corners fall just outside and soften, so it sits in its surroundings instead of looking pasted on | `--oval` |
| Aperture | Depth of field outside the focus area: blur that grows with distance from the focal plane | `--aperture`, `--max-blur` |
| Field blur | Blur that grows with distance from the focus area, whatever the depth | `--edge` |
| Context | Elements the focus area stretches to reach, because the subject needs them | `--with` (a marked trigger is reached automatically) |
| Finish | Vignette, the ground past the UI's edge, grain | `--vignette`, `--ground`, `--grain` |
| Motion | The same shot of a moving UI, frame-exact, in slow motion; and tracking shots, where the camera travels along the UI at a fixed angle with focus under the middle of the frame. The camera never rotates | `roll.mjs`: `--speed`, `--seconds`, `--travel-to`, `--travel`, `--rack-to`, `--drift zoom=`, `--ease`, `--start-at` |
| Sized for a platform | The same shot at the exact pixels and framing for Instagram (feed, story, reel), LinkedIn, X, Open Graph, web heroes and vertical video; several at once | `--for ig-portrait,ig-story,li-post,og`; `--for list`; `references/sizes.md` |

`node scripts/shoot.mjs --help` and `node scripts/roll.mjs --help` list every flag with its default.

## Workflow

1. **Name the subject and the story.** One element: a popover, a row, a line of code, a control. One sentence for what the viewer should take away ("the guard runs these six rules before a release ships"). Then what it needs around it to be understood: the button it opened from, the column headers, the title of the panel. If you can't name the subject, there is no shot yet.
2. **Get the source into its state.** A real app: the URL, `--storage` for a signed-in session, `--click` / `--hover` / `--prepare` to open the menu, `--hide` for cookie bars. A faux UI: any HTML page, or a Stageshow stage via its `?capture=<example>` route with `--plane .ss-stage`. An existing screenshot: pass the image and `--rect`. Build a faux screen full and quiet: most of it will be out of focus, so it needs believable structure, not readable detail. `references/capture.md` has each case, and what to do when a selector isn't found.
3. **Choose the angle from the sheet.** `node scripts/shoot.mjs <source> --focus <selector> --sheet` draws every look side by side, each marked `passes` or with what fails. Pick by where the UI's weight is relative to the subject: the plane should fall away *behind* the subject into the fullest part of the screen. `references/look.md` describes each look and when it suits.
4. **Frame it.** Shoot with `--gate`. Move the subject off-center with `--at` so the frame fills with UI rather than ground; zoom until the subject's text is the largest thing in the frame but the subject is whole (a wide row may bleed). Fix every line the gate prints; each names its flag.
5. **Set the lens, lightly.** Defaults are the look. Change one thing at a time and re-shoot: `--aperture` up for a faster falloff, `--oval` up if too much of the subject goes soft (1.4 holds it corner to corner) or down for a tighter pool of focus, `--edge` up to soften what lies beside the subject at its own depth, `--vignette` 0.6 for near-black corners on a dark UI. On a light UI set `--ground` to the page's color and keep the vignette at or under 0.3.
6. **Look at it.** Open the image at full size and run the questions in `references/verify.md`: what does the eye land on first, can you say where the subject lives, is anything sharp that shouldn't be or soft that shouldn't be. The gate checks geometry; it cannot see that the brightest thing in the frame is a green dot in the blurred distance.
7. **For motion, roll.** `scripts/roll.mjs` takes the same flags and adds time. It holds the page's clock and steps it one frame at a time, so slow motion is exact. Move the camera the way a product film does: along the UI (`--travel-to`, `--travel`), angle fixed, focus under the middle of the frame, never turning around the subject; or hold it and pull focus between two elements (`--rack-to`). Moves ramp along a Bezier curve (`--ease gentle|settle|reveal|linear|rack`). It writes a contact sheet beside the clip: read the sheet, then watch the clip. `references/motion.md` covers speed, the start of the clip, which camera move to use and how to ease it, and filming a Stageshow animation.

## Commands

```sh
npm install                                   # once: playwright-core; uses your installed Chrome
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --sheet    # pick an angle
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --at 0.46,0.42 --gate
node scripts/shoot.mjs https://app.example.com/issues --storage auth.json --click '#filter' --focus '[role=menu]' --gate
node scripts/shoot.mjs capture.png --rect 244,330,750,38,8 --lift 10 --look fall         # an existing screenshot
node scripts/roll.mjs 'examples/tideway/index.html?play=1' --focus '[data-lens=trigger]' --travel-to '.guard .switch' --from-load --speed 0.5 --zoom 2.6   # a tracking shot
node scripts/roll.mjs 'http://stageshow.localhost:1355/?capture=dark-hero' --plane .ss-stage --focus-at 300,172 --travel 330,0 --zoom 4.2 --dpr 5 --start-at deploy --speed 0.5
node scripts/selftest.mjs                     # the lens end to end, no eyes needed
```

Stills default to 1600 × 1200 at 2x (3200 × 2400 px); clips to 1920 × 1200 at 30 fps, half speed. Output by extension: `.png`, `.jpg`, `.webp`; `.mp4`, `.mov`, `.webm`, or a folder of PNG frames. Clips need `ffmpeg` on the PATH unless you ask for frames.

## The gate

`--gate` ends `shot passed` (or `clip passed`) only when none of these printed. Each is something a viewer sees; none is a matter of taste. Don't clear one by loosening a flag until it stops printing: fix what it describes.

| Line | What it means | Usual fix |
|---|---|---|
| `subject:` | The focus element is cut by the frame, outside it, or under 14% of its width | `--zoom`, `--at`; `--bleed` only for a row or panel that is meant to run off |
| `soft subject:` | The middle of the subject is out of focus, or its corners blur by more than 14px (a soft edge is intended; this is past it) | `--oval` up, less `--aperture` / `--tilt`, or drop a `--with` that pulls the focus area away |
| `soft source:` | Fewer capture pixels than output pixels at the focus point | `--dpr` up (the line says to what), or less `--zoom` / `--scale` |
| `ground:` | Over 30% of the frame is empty ground past the UI's edge | `--zoom` up, `--at` toward the UI's bulk, a larger `--viewport` |
| `horizon:` | The frame looks past the plane's vanishing line | `--distance` up or `--tilt` down |
| `flat:` | No blur over 4px anywhere | `--aperture` or `--tilt` up |
| `deep focus:` | Over half the UI is sharp | `--aperture` or `--edge` up |
| `focus lost:` (clips) | The focus element left the page for some frames | Start later, shorten, or focus something that stays |

Also printed, not gate lines: `focus area reaches:` names a trigger the lens found and stretched the focus area to; a `note:` when a lifted element has no marked trigger, so you can decide whether something should be brought in with `--with`.

## Examples

`examples/tideway/` is a faux release tool built to be shot: a full, quiet screen with one popover (`data-lens="guard"`), its trigger, a selected row and a code panel. `examples/ledgerline/` (invoicing) and `examples/cadence/` (a team calendar) each come in light and dark (`--light`, `--dark`). `examples/gallery/index.html` shows what the flows produce on all three, stills and tracking shots, with the command under each. `examples/gold/` holds what the commands above produce; they are the bar. Hold yours beside the closest one at the same size.

| Gold | What to learn |
|---|---|
| `guard-rise.jpg` | A popover, off-center, set apart by a broad shadow; an oval focus area over its rules that reaches its trigger, so it reads as opened, not floating; its far corners and footer soften into the list behind |
| `row-fall.jpg` | A subject in the plane: one row sharp edge to edge, bleeding off the frame, the popover above it now part of the blur |
| `code-low.jpg` | A grazing angle on one line of code: a thin band of focus, a long run of blur, the capture taken at a higher `--dpr` to stay sharp at that zoom |
| `../gallery/` | Open `examples/gallery/index.html` (also the skill's GitHub Pages site): light and dark stills of the faux UIs, real websites, the camera moves (rack focus, push in, eased travel) and Stageshow scenes filmed with them |

## With Stageshow

Stageshow (the sibling skill in this plugin) builds the faux UI and its motion; Lensshot films it. A stage is a page like any other: serve the Stageshow playground (`npm run dev` in its folder) and point at `?capture=<example>`, with `--plane .ss-stage` so the stage, not the browser viewport, is the surface. `--start-at <mark>` begins the clip at an `act.mark()`; the held clock drives the stage's timers, animation frames and CSS motion together, so a beat that lasts 300 ms lasts exactly 18 frames at half speed and 30 fps. `references/motion.md` has the details and the limits.

## The references

`references/look.md`: the anatomy of the look, each camera angle, and lens settings by intent. `references/capture.md`: real apps, faux UI, screenshots, lifting and context. `references/motion.md`: clips, slow motion, the clock, drift, Stageshow. `references/verify.md`: what to check with your eyes, and a hand-over note.
