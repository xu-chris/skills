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
- **Adrift.** Half the frame is empty ground past the UI's edge, with the UI floating in it like a card. A product shot is a close-up: the UI runs off the frame on most sides (`ground:`). The exception is deliberate: one control or panel alone on an empty ground, as the wide shot of a film (`--isolated`, usually with `--key`); it works on any ground colour as long as the emptiness is one calm, even tone with nothing half-visible in it, and the subject is still whole and sharp.
- **Costume.** Blur, tilt, vignette and grain all turned up until it reads as an effect. The reference look is restrained: a light vignette, blur that is only obvious far from the subject, a surface that still looks like the product.

The fix is nearly always framing, not more effect: closer, the subject off-center toward where the UI is fullest, its context inside the band of focus, and the lens left near its defaults.

## What it does

| Part | What it is | Flags |
|---|---|---|
| Angle | The UI plane turned in 3D: tipped back, spun in its own plane, turned sideways, seen through a perspective lens. The angle follows the frame's shape: a landscape frame looks along the surface (`rise`, `fall`, `low`, `desk`, `side`); a tall one turns the camera so the band of focus runs down the frame (`column`, `aisle`) or looks nearly straight down (`over`) | `--look`, `--tilt`, `--spin`, `--pan`, `--distance` |
| Framing | How large the UI is at the subject, and where the subject sits in the frame | `--zoom`, `--at`, `--size`, `--scale` |
| Focus | The element (or point) the lens is focused on | `--focus`, `--focus-text`, `--focus-at`, `--rect` |
| Depth | A popover or menu in focus is its own layer: raised 24 px off the surface toward the lens, so it shifts against the page and blurs by its own depth, over a broad, dark, soft shadow. `--lift 0` leaves it where the page drew it | `--shadow`, `--shadow-spread`, `--lift`, `--layer` |
| Focus area | A band, as a flat-field macro lens draws it: the lens is sharp where the surface meets its focal plane, so focus is a strip right across the tilted surface at the subject's depth, broad where the surface is near and tapering away, with blur in front of it and behind. It is as deep as the subject needs, less a little, so the subject's far corners soften. There is no spot focus: what lies beside the subject at its depth is sharp too | `--band` (its depth) |
| Aperture | A thin lens on a full-frame sensor: blur grows from the focal plane on, by f-stop, magnification and distance and nothing else. The stop is solved from `--band` unless given; the log prints the lens (focal length, f-stop, subject distance, depth of field) | `--f-stop`, `--band`, `--max-blur` |
| Field blur | A softening toward the far ends of the band, whatever the depth | `--edge` |
| Context | Elements the band deepens to reach, because the subject needs them | `--with` (a marked trigger is reached automatically) |
| Light | A key light on the subject: the band of focus is lit in full and the surface falls into the dark away from it. On a dark UI this is the low-key film look; darkness isolates the subject, so the blur can stay mild and more stays readable | `--key` (0.5 to 0.8; default off) |
| Finish | Vignette, the ground past the UI's edge, grain | `--vignette`, `--ground`, `--grain` |
| Motion | The same shot of a moving UI, frame-exact, in slow motion; and tracking shots, where the camera travels along the UI at a fixed angle with focus under the middle of the frame. The camera never rotates | `roll.mjs`: `--speed`, `--seconds` (or `fit`), `--travel-to`, `--travel`, `--rack-to`, `--rack-at`, `--drift zoom=`, `--ease`, `--start-at`, `--skip`, `--fade-in` |
| Timing | The scene is played through unseen before any frame is drawn: when the page moves and settles, the marks it passes, when each element appears and changes. A clip's length, its start and the moment a rack focus lands come from that | `scout.mjs`; `roll.mjs --seconds fit`, `--rack-at <mark or seconds>` |
| A film | Several short shots, one event each, cut hard, each coming up out of the dark; directed like a car reveal: a part first, then more and more use; closer than a still, the angle changing from shot to shot (`straight`, then `even`, then a dolly), close shots and wide or isolated ones in turn | `--fade-in 0.4`, `--key`, `--isolated`; `references/sequence.md` |
| Sized for a platform | The same shot at the exact pixels and framing for Instagram (feed, story, reel), LinkedIn, Twitter (X), Open Graph, web heroes and vertical video; several at once | `--for ig-portrait,ig-story,li-post,og`; `--for list`; `references/sizes.md` |

`node scripts/shoot.mjs --help` and `node scripts/roll.mjs --help` list every flag with its default.

**The lens lab, for finding a shot by hand.** `node scripts/lab.mjs <url|file|image>` captures the UI flat and opens one self-contained page with it under the same simulated camera: sliders for tilt, pan, spin, focal length, f-stop and zoom, click to focus, drag to slide the surface under the lens, the band of focus drawn on the surface, popovers and menus found in the page raised above it as layers of their own (a Lift slider sets how far), and the camera's place in three views (top, front, left) where it can be dragged. The Copy button in the bar on top holds the flags that take that shot (hover it to read them). It also keys a move: a timeline under the picture carries a start and an end keyframe: click the first diamond and set the framing, click the last and set it again (every slider belongs to the keyframe: where the camera is over the surface, the focus point, the angle, the lens, the light, the lift), play it or drag along the timeline to look through the move, and the button then copies `roll.mjs` flags with the start as the shot's own and the end as `--end-*` for whatever differs. A Motion blur switch previews a 180° shutter and adds `--shutter 180`. When the person hands back such a line, run it as given with the same source. Offer it when the person wants to choose the angle or the depth of field themselves, or when two rounds of framings have not landed: it is faster than describing angles in words. With no source it opens the skill's examples, one dark and one light. `roll.mjs ... --dry` checks a clip's exact framing and timing without rendering it. `frame.mjs`, `scout.mjs` and `direct.mjs` have `--help` too.

## Workflow

0. **Direct it first.** `node scripts/direct.mjs <source> --story reveal|cause|read|detail|result|place --focus <selector> --for <sizes> --audience feed|site|docs|deck|film` decides the angle (by the story and the frame's shape), the camera move, its easing, speed and length and which part of the interaction to show, from the story and where it will be seen. It watches the scene play to time the clip (where to start, how long to run, when a rack focus lands), checks every size's framing over the whole move, and prints the commands. `references/direct.md` is the same tree in words. The steps below are what it automates, and what to do when its plan needs adjusting.
1. **Name the subject and the story.** One element: a popover, a row, a line of code, a control. One sentence for what the viewer should take away ("the guard runs these six rules before a release ships"). Then what it needs around it to be understood: the button it opened from, the column headers, the title of the panel. If you can't name the subject, there is no shot yet.
2. **Get the source into its state.** A real app: the URL, `--storage` for a signed-in session, `--click` / `--hover` / `--prepare` to open the menu, `--hide` for cookie bars. A faux UI: any HTML page, or a Stageshow stage via its `?capture=<example>` route with `--plane .ss-stage`. An existing screenshot: pass the image and `--rect`. Build a faux screen full and quiet: most of it will be out of focus, so it needs believable structure, not readable detail. `references/capture.md` has each case, and what to do when a selector isn't found.
3. **Find the framing before shooting.** `node scripts/frame.mjs <source>` lists what on the page can be focused; with `--focus` (and `--for` for each size wanted) it tries the angles that suit each frame's shape, every zoom and subject position against the gate's geometry without rendering, and prints flags that pass, or says none does and why. Give it a clip's move flags (`--travel-to`, `--rack-to`, `--drift`, or `--clip` for a held camera) and it checks the move's first, middle and last frame against the page as it plays. Start from its answer instead of guessing: a guess costs a render, and tall, square and banner frames rarely pass on the first one. Then choose between the angles it offers by eye: `node scripts/shoot.mjs <source> --focus <selector> --sheet` draws every look side by side, each marked `passes` or with what fails. Pick by where the UI's weight is relative to the subject: the plane should fall away *behind* the subject into the fullest part of the screen. `references/look.md` describes each look and when it suits.
4. **Frame it.** Shoot with `--gate`, from the flags `frame.mjs` gave. Move the subject off-center with `--at` so the frame fills with UI rather than ground; zoom until the subject's text is the largest thing in the frame but the subject is whole (a wide row may bleed). Fix every line the gate prints; each names its flag.
4a. **Hold it beside the closest gold example** (the table under Examples, and the social sizes and camera moves in `examples/gallery/`) at the same size before touching the lens. Rules get skimmed; an example of the same shape shows what the frame should be full of.
5. **Set the lens, lightly.** Defaults are the look. Change one thing at a time and re-shoot: `--f-stop` down (2.8, 2) for a faster falloff, which also softens the subject's own edges as on a real lens, `--band` up if too much of the subject goes soft (1.2 holds it corner to corner) or down for a thinner band, `--edge` up to soften the band's far ends, `--vignette` 0.6 for near-black corners on a dark UI. The ground takes the page's own background and a light page gets a softer shadow and vignette automatically (a `note:` says so); override with `--ground`, `--shadow`, `--vignette`. `--band` up cures a soft subject but sharpens more of the UI, which can trip `deep focus:`; raise `--aperture` with it.
6. **Look at it.** Open the image at full size and run the questions in `references/verify.md`: what does the eye land on first, can you say where the subject lives, is anything sharp that shouldn't be or soft that shouldn't be. The gate checks geometry; it cannot see that the brightest thing in the frame is a green dot in the blurred distance.
7. **For motion, roll.** For more than one event, plan a sequence of short shots instead of one long clip (`references/sequence.md`). `scripts/roll.mjs` takes the same flags and adds time. It holds the page's clock and steps it one frame at a time, so slow motion is exact. Move the camera the way a product film does: along the UI (`--travel-to`, `--travel`), angle fixed, focus under the middle of the frame, never turning around the subject; or hold it and pull focus between two elements (`--rack-to`, landing on a moment with `--rack-at`). Before drawing anything it plays the scene through and prints when the page moves and settles (`scene:` lines); `--seconds fit` ends the clip a beat after it settles, and `scout.mjs` shows the same timeline by itself. Moves ramp along a Bezier curve (`--ease gentle|settle|reveal|linear|rack`). It writes a contact sheet beside the clip: read the sheet, then watch the clip. `references/motion.md` covers speed, the start of the clip, which camera move to use and how to ease it, and filming a Stageshow animation.

## What goes wrong every time

Each of these cost renders before it became a rule:

- **Guessing a framing for a new shape.** Run `frame.mjs` first. A framing that passes at 4:3 usually fails at 9:16, 1:1 and 4:1.
- **A popover in a banner.** A 3:1 or 4:1 frame wants a subject that is itself wide: a row, a toolbar, a line of code.
- **A small surface in a tall frame.** A Stageshow stage or a card is a few hundred px wide; a story needs it at `--zoom` 3 to 4 and a capture to match (`--dpr 5` or 6). If `frame.mjs` finds nothing, use a larger surface, not a looser gate.
- **A rack focus whose far end is off the frame.** The camera holds, so both elements must be in the picture at the start; `roll.mjs` refuses otherwise. Pick two elements near each other, or lower `--zoom`.
- **A rack focus between two things at one depth.** Focus is a band across the surface: two elements side by side at `rise` are both in it, and pulling focus changes nothing (`rack:` says so). Pick the look whose depth runs from one to the other: `column` or `aisle` for side by side, `rise`, `fall` or `low` for one above the other.
- **A landscape angle in a tall frame.** At `rise` in 9:16 the band is a short strip across a narrow frame and the rest of the height is blur. A tall frame gets `column` by default: the band runs down it, and a whole column of the UI is sharp.
- **A push on top of a tight frame.** `--drift zoom=` enlarges the subject until the frame cuts it. Start wider than the still would be.
- **A push on a scene that already moves its own camera.** Stageshow stages can push in by themselves; a Lensshot move on top fights it. Hold the camera (`--lock`) and let the stage do it.
- **Focusing the thing that moves.** The camera follows its focus element, so a dragged row or a flying card drags the whole UI across the frame. Focus a neighbour that stays put and pass `--lock`, with `--band` up to take in the mover.
- **A stage in a tall frame.** Stageshow stages have a compact layout at narrow widths: a narrower `--viewport` (say `420x800`) gives a taller, tighter stage that fills 9:16 better than the wide one zoomed in.
- **A list whose columns must pair.** Names left, statuses right: at `rise` or `fall` the spin slides one column against the other. Use `desk` or `--spin -10`.
- **Sharp neighbours stealing the eye.** The band keeps everything at the subject's depth sharp, right across the frame. If a neighbour there is as loud as the subject, turn the surface so it leaves the band (another `--look`), thin the band (`--band 0.6`), or hide it (`--hide`).
- **Focusing the trigger when the menu is the subject.** A menu or popover that opens during the clip can be the `--focus` itself: the camera is framed and focused on where it will be, and it opens into focus (a `note:` says when). Focus its trigger instead and the menu opens below the band, as a blur. For a still it must be open already (`--click`, `--prepare`), or take the clip's `--poster`.
- **Isolating with blur alone.** Opening `--f-stop` until only one line is readable loses the subject's own contents. On a dark UI let light do it: `--key 0.6`, lens at its defaults. A whole menu stays readable and the rest sinks into the dark.
- **A shot that starts at full brightness after a cut.** In a sequence each shot comes up out of the dark: `--fade-in 0.4`. Not for a single clip in a feed, whose first frame must already be the picture.
- **A dead-still camera.** A clip whose frame never moves reads as a screen recording with a filter. When the UI's own motion is the event, hold the focus (`--lock`) and still creep in slowly: `--drift zoom=8% --ease linear`. Small and slow; a zoom is fine.
- **A clip that ends mid-move, or idles.** Read the `scene:` lines `roll.mjs` prints: they say when the page moves and when it has settled. `--seconds fit` sets the length from them.

When a shot is corrected for a reason not listed here, add it: the next shot gets it for free. `references/teaching.md` shows the commonest failures beside a good shot of the same subject.

## Limits

The gate catches mistakes, not dull ideas: a shot can pass every line and still not be worth looking at, so look at it. The lens cannot improve its source: a sparse or ugly screen stays one, out of focus. A surface a few hundred pixels across (a single card, a small Stageshow stage) rarely survives a tall frame: at the zoom that fills it, type goes soft and the backdrop shows. Shoot those wide, or build the scene larger. The play-through that times a clip needs the held clock: a page filmed with `--clock real` (video, a canvas on its own timers) is not scouted, so its end frame is checked from the first frame's layout only and `--rack-at` takes seconds, not a mark. And it sees motion (the DOM changing, transitions and animations running), not meaning: it knows when the page settles and when the element you name changes, not which change is the one your story is about. Name that element (`--then`) or mark the beat in the scene.

## Commands

```sh
npm install                                   # once: playwright-core; uses your installed Chrome
node scripts/frame.mjs examples/tideway/index.html                                        # what can be focused
node scripts/direct.mjs examples/tideway/index.html --story reveal --focus '[data-lens=guard]' --for ig-reel,li-video --audience feed   # the plan and its commands
node scripts/frame.mjs examples/tideway/index.html --focus '[data-lens=guard]' --for ig-story,li-portrait,og   # flags that pass, per size
node scripts/scout.mjs 'examples/tideway/index.html?play=1' --from-load --focus '[data-lens=guard]'            # when the scene moves and settles
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --sheet    # pick an angle
node scripts/shoot.mjs examples/tideway/index.html --focus '[data-lens=guard]' --at 0.46,0.42 --gate
node scripts/shoot.mjs https://app.example.com/issues --storage auth.json --click '#filter' --focus '[role=menu]' --gate
node scripts/shoot.mjs capture.png --rect 244,330,750,38,8 --lift 10 --look fall         # an existing screenshot
node scripts/roll.mjs 'examples/tideway/index.html?play=1' --focus '[data-lens=trigger]' --travel-to '.guard .switch' --from-load --speed 0.5 --zoom 2.6   # a tracking shot
node scripts/roll.mjs 'http://stageshow.localhost:1355/?capture=dark-hero' --plane .ss-stage --focus-at 300,172 --travel 330,0 --zoom 4.2 --dpr 5 --start-at deploy --speed 0.5
node scripts/selftest.mjs                     # the lens end to end, no eyes needed
```

Stills default to 1600 × 1200 at 2x (3200 × 2400 px); clips to 1920 × 1200 at 30 fps, half speed. Output by extension: `.png`, `.jpg`, `.webp`; `.mp4`, `.mov`, `.webm`, or a folder of PNG frames. Clips need `ffmpeg` on the PATH unless you ask for frames. An `.mp4` is a high-quality master for uploading; add `--crf 23` for one a web page serves as is.

## The gate

`--gate` ends `shot passed` (or `clip passed`) only when none of these printed. Each is something a viewer sees; none is a matter of taste. Don't clear one by loosening a flag until it stops printing: fix what it describes.

| Line | What it means | Usual fix |
|---|---|---|
| `subject:` | The focus element is cut by the frame, outside it, or under 14% of its width | `--zoom`, `--at`; `--bleed` only for a row or panel that is meant to run off |
| `soft subject:` | The middle of the subject is out of focus, or its corners blur by more than 14px (a soft edge is intended; this is past it) | `--band` up or a higher `--f-stop`, less angle, or drop a `--with` that pulls the band away |
| `soft source:` | Fewer capture pixels than output pixels at the focus point | `--dpr` up (the line says to what), or less `--zoom` / `--scale` |
| `ground:` | Over 30% of the frame is empty ground past the UI's edge | `--zoom` up, `--at` toward the UI's bulk, a larger `--viewport` |
| `bare:` | Over half the frame has nothing on it: ground, plus surface with no text or controls within reach (a blank window body, blurred, is as empty as the ground); or such a band along one edge | `--at` toward the content, `--zoom` up, another `--look` |
| `horizon:` | The frame looks past the plane's vanishing line | `--distance` up or `--tilt` down |
| `flat:` | No blur over 4px anywhere | `--f-stop` down, `--band` down, or the angle up |
| `deep focus:` | Over half the UI is sharp | `--band` down or a lower `--f-stop`, a steeper angle, or closer (a higher `--zoom` is shallower at the same stop) |
| `rack:` (clips) | A rack focus whose far end is outside the frame, or at the same depth as its start | `--zoom` down or `--at`; a look whose depth runs between the two |
| `focus lost:` (clips) | The focus element left the page for some frames | Start later, shorten, or focus something that stays |

A clip is judged before it is rendered, on its first, middle and last frame, each against the page as the play-through found it at that moment; a failure costs seconds, and says `clip failed before rendering`.

Also printed, not gate lines: `scene:` and `marks:` (a clip's timeline); `focus area reaches:` names a trigger the lens found and deepened the band to; a `note:` when a lifted element has no marked trigger, so you can decide whether something should be brought in with `--with`.

## Examples

`examples/tideway/` is a faux release tool built to be shot: a full, quiet screen with one popover (`data-lens="guard"`), its trigger, a selected row and a code panel. The popover is open as the page loads and covers part of the list: for a shot of the row or the trigger alone, `--hide '[data-lens=guard]'`. `examples/ledgerline/` (invoicing) and `examples/cadence/` (a team calendar) each come in light and dark (`--light`, `--dark`). `examples/gallery/index.html` shows what the flows produce on all three, stills, social sizes and camera moves, with the command under each. `examples/gold/` holds what the commands above produce; they are the bar. Hold yours beside the closest one at the same size.

| Gold | What to learn |
|---|---|
| `guard-rise.jpg` | A popover, off-center, set apart by a broad shadow; a band of focus deep enough for its rules that reaches its trigger, so it reads as opened, not floating; its far corners and footer soften into the list behind |
| `row-fall.jpg` | A subject in the plane: one row sharp edge to edge, bleeding off the frame, the popover above it now part of the blur |
| `code-low.jpg` | A grazing angle on one line of code: a thin band of focus, a long run of blur, the capture taken at a higher `--dpr` to stay sharp at that zoom |
| `../gallery/` | Open `examples/gallery/index.html` (also the skill's GitHub Pages site): light and dark stills of the faux UIs, real websites, the camera moves (rack focus, push in, eased travel) and Stageshow scenes filmed with them |

## With Stageshow

Stageshow (a separate skill, in the `marketing` plugin of the same marketplace) builds the faux UI and its motion; Lensshot films it. A stage is a page like any other: serve the Stageshow playground (`npm run dev` in its folder) and point at `?capture=<example>`, with `--plane .ss-stage` so the stage, not the browser viewport, is the surface. `--start-at <mark>` begins the clip at an `act.mark()`; the held clock drives the stage's timers, animation frames and CSS motion together, so a beat that lasts 300 ms lasts exactly 18 frames at half speed and 30 fps. `references/motion.md` has the details and the limits.

## The references

`references/look.md`: the anatomy of the look, each camera angle, and lens settings by intent. `references/capture.md`: real apps, faux UI, screenshots, lifting and context. `references/motion.md`: clips, slow motion, the clock, timing from the scene, drift, Stageshow. `references/direct.md`: the decision tree from story and placement to angle, move and interaction. `references/sequence.md`: a film of several shots: one event per shot, the cut, light and pacing, and how to take an existing film apart. `references/sizes.md`: every `--for` size, where the subject goes in each, and framing by shape. `references/teaching.md`: bad and good shots of one subject, side by side. `references/verify.md`: what to check with your eyes, and a hand-over note.
