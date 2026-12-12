# Motion

`scripts/roll.mjs` is `shoot.mjs` over time: the same camera, lens and flags, one frame after another, encoded as a clip. Slow motion is its natural speed. A shallow-focus close-up moves across the frame faster than the same motion seen whole, so at real time a 200 ms transition is a flicker; at half or quarter speed it is the shot.

## The clock

By default the page's clock is **held and stepped** (`--clock virtual`). `clock.mjs` is injected before the page's own code and replaces `performance.now`, `Date`, `setTimeout`/`setInterval` and `requestAnimationFrame`; until the first frame it passes everything through, so the page loads and settles in real time. Then it freezes, and for each frame of the clip it moves time forward by exactly `1000 / fps × speed` ms: timers due by then fire in order, one round of animation frames runs, and every CSS transition, CSS animation and Web Animation is set to the new time. Then the frame is captured and rendered, however long that takes.

So:

- Every frame is the scene at an exact time. Nothing drops, doubles or stutters, and two renders of the same clip are the same.
- Slow motion costs nothing and loses nothing: `--speed 0.25` is a quarter of the step, with the motion sampled four times as finely, not frames interpolated.
- Render time is unrelated to clip time. Expect about a quarter to half a second per 1920 × 1200 frame.

It drives anything built on those clocks: CSS, the Web Animations API, React and other frameworks, Stageshow's `Act` scripts, most animation libraries. It does not drive `<video>`, GIFs, audio, or motion pushed from a server; and a page whose scripts captured the timer functions before the clock was installed (rare: it is injected first) keeps its own. For those use `--clock real`: the page runs slowed down (`--slow N`; Stageshow stages and CSS animations honor it, other JavaScript motion does not) and is sampled on the wall clock, a few ms loose.

## Where the clip starts

- **As the page settles** (default): the clip starts wherever the scene is after load and `--wait`. Fine for a loop; arbitrary for a one-off entrance.
- **`--start-at <mark>`**: wait until an element carries `data-mark="<mark>"`. A Stageshow stage sets it from `act.mark('<mark>')`, so `--start-at deploy` begins on that beat. On your own page, set the attribute when the moment arrives.
- **`--delay N`**: then let the scene run N ms more in real time.
- **`--skip N`**: once the clock is held, step N ms of the scene's own time before the first frame. Exact, and it works with `--from-load`, where `--delay` cannot (the page is held, so waiting moves nothing).
- **`--from-load`**: hold the clock from the page's first line, so the clip begins at the scene's own time zero and an entrance plays from its first frame. Only for self-contained pages: one that needs timers to finish booting never will, and the script says so.

`--seconds` is the clip's length; it shows `seconds × speed` of the scene. A 2.4 s beat at `--speed 0.4` needs `--seconds 6`. The script prints both.

## What a push does to focus

`--drift zoom=` moves the camera, it does not zoom the lens: a dolly in. Three things change together, as they do on a rig. The subject grows. The perspective steepens, because the same lens is now closer (the camera distance falls as the zoom rises). And the lens holds less depth: depth of field falls faster than the magnification rises, so the band of focus is deepest at the wide end and thins onto the subject as the camera arrives; a 30% push starts with a band about half again as deep as it ends. The gate judges deep focus where the camera is closest. `--band` is the band at the move's tightest frame. Pulling out runs it backwards: focus opens up as the surroundings come in.

## Timing from the scene

Before it draws anything, `roll.mjs` opens the page once more and plays the clip's whole span on the held clock, only measuring. That takes seconds. From it:

- **`scene:` lines** say when the page moves and when it has settled, in the clip's seconds: `the page moves 0.4s-3.1s of 6s and has settled by 3.1s`. It warns when the clip cuts the scene off mid-move, when its tail shows nothing new, and when nothing happens for the first few seconds (with the `--skip` that fixes it). Movement is the DOM changing and transitions or animations running; an endless spinner does not count.
- **`marks:`** lists every `data-mark` the scene passes and when.
- **`--seconds fit`** sets the length to a beat (1.4 s) after the scene settles, between 3 and 20 s.
- **The gate checks the move's first, middle and last frame against the page as it is at each of those moments**, before rendering. A travel to an element that only appears, or moves, during the clip ends where that element is at the end. A failure says `clip failed before rendering`.
- **`--rack-at`** (below) can name a mark, because the mark's time is known.

`node scripts/scout.mjs <source> --focus <sel> --then <sel>` prints the same timeline without a clip, with when each named element appears, first changes and has settled, and suggests `--skip` and `--seconds`. `frame.mjs` takes the move's flags and runs the same play-through, so the framing it returns holds from the first frame to the last. `direct.mjs` uses both.

The play-through needs the held clock: with `--clock real` there is none, the last frame is checked from the first frame's layout, and `--rack-at` takes seconds. `--no-scout` skips it.

## Focus that follows

The focus element is measured every frame, so a subject that moves, grows or opens keeps its focus, its lift and its exact outline. The focal point eases after it (about 160 ms behind) so a snap in the UI doesn't snap the lens; `--lock` freezes the focus where it was on frame one. The zoom is fixed from the first frame: a popover that scales in should grow in the frame, not have the camera compensate.

If the subject doesn't exist yet on the first frame (a row about to be inserted), the selector won't be found. Start later, or give the place it will appear with `--rect` and let the scene arrive in focus. If it leaves mid-clip the lens holds its last position and the script prints `focus lost:`.

## Moving the camera

The camera moves **along** the UI. It does not turn around it. Think of filming a car's interior: the camera glides over the dashboard on a slider at one angle, a shallow band of focus passing over stitching and dials. A camera that rotates around a flat UI reads as a 3D demo; `roll.mjs` has no rotation key, and says so if asked.

**Tracking shot.** `--travel-to <selector>` starts with the focus element under the middle of the frame and ends with the target there; `--travel dx,dy` moves by a distance on the page instead. The angle, the zoom and the band of focus stay fixed in the frame: focus is always at the depth of what is under the middle (the `--at` position), so elements come into focus as they arrive and leave it as they go. Travel along the band (down a column at `column`, along a row at `rise`) and things stay sharp as they pass; travel across it and each thing crosses the band in turn. The move ramps up and down along the `--ease` curve.

- Go closer than a still: `--zoom` 2.2 to 4, with `--dpr` 4 or 5. A tracking shot is a macro.
- Travel along something: a row, a column of rules, from a control to what it changed. Start and end on things worth reading, and keep both inside the UI, away from its edge, or the first or last frames show empty ground (`ground:`).
- 250 to 700 px over six to eight seconds. Slower is better; a fast move across blur is just smear.
- It combines with the UI's own motion under the held clock: travel down a list while its items tick on.

**Push in, pull out.** `--drift zoom=0.3` eases the zoom over the clip, centered on the still's value; a negative value pulls out. A push draws the eye onto a detail; a pull-out starts on the detail and gives it its surroundings. `--drift x=,y=` shifts where the subject sits in the frame. Hold the camera still when the UI itself is doing something large: two motions compete.

**Rack focus.** `--rack-to <selector>` holds the camera and pulls focus from the focus element to another: the frame does not move, the sharp area does, pausing on each end. `--rack-at` says when the pull lands: a time in the clip (`--rack-at 3.2`) or a mark the scene passes (`--rack-at saved`), so focus arrives as the thing changes; `--rack-over` is how long the pull takes (default about a third of the clip, at least 0.8 s). Without `--rack-at` the pull sits in the middle of the clip. Focus is a band across the surface, so the two ends must lie at different depths: `roll.mjs` prints `rack:` when they share a band, and names the looks whose depth runs between them. It is the quietest move and often the best one for two related things: a control and its result, a label and its number. Both ends must be in the frame from the start, so frame wider than a tracking shot (`--zoom` 1.6 to 2.2) and place the first subject off-center with `--at`. It does not combine with travel.

## The moves, and which to use

Film's vocabulary, mapped to what a macro shot of a UI can use. On a real macro rig, depth of field is millimeters and magnification exaggerates every movement, so the moves that work are slow, on rails, and few.

| Move | In film | Here | Use it for |
|---|---|---|---|
| Static | Locked-off tripod | No move flags | The UI's own animation is the event. The default choice |
| Truck | Camera slides sideways | `--travel dx,0` or `--travel-to` along a row | Reading across: a row, a toolbar, a timeline |
| Boom / pedestal | Camera rises or sinks | `--travel 0,dy` or `--travel-to` down a column | Reading down: a list, a set of rules, a form |
| Tracking | Camera follows a route | `--travel-to <selector>` | From a cause to its effect, both worth reading |
| Push in | Dolly toward the subject | `--drift zoom=0.3` | Arriving on the payoff; tension, intimacy |
| Pull out | Dolly away | `--drift zoom=-0.3` | Detail first, then its context |
| Truck with push | Slider plus dolly | `--travel-to … --drift zoom=0.2` | A hero move ending on the result |
| Rack focus | Follow-focus pull | `--rack-to <selector>` | Two related things in one frame |

Left out on purpose:

- **Pan, tilt, roll, arc.** They turn the camera. Around a flat surface that reads as a 3D demo, not a camera, and a roll reads as unease. The angle is chosen once, with the look.
- **Zoom as a lens zoom, and the dolly zoom.** With one flat subject a lens zoom and a push look the same, so there is one control. A dolly zoom needs a background that changes against a held subject; `--distance` changes only how the surface converges, and the effect is disorienting by design.
- **Handheld.** Shake at macro scale throws a thin plane of focus off the subject. The held clock is the tripod and the remote release: every frame is exact, and nothing here adds jitter.
- **Motion blur by default.** Each frame is an instant unless `--shutter` opens it (below).

One move per clip. If the UI animates, prefer static or a slow truck; if nothing on the page moves, the camera should.

## Easing

A move is keyed the way a motion-control slider is: a cubic Bezier from rest to rest. Abrupt starts and stops look like a jolt at this magnification. `--ease` names the curve:

| `--ease` | Handles | Feel | Use for |
|---|---|---|---|
| `gentle` (default) | 0.42, 0, 0.58, 1 | Even ramp up and down | Push in, pull out, most travel |
| `settle` | 0.25, 0.1, 0.25, 1 | Leaves with momentum, long tail in | A move that ends on the hero: the camera settles onto it |
| `reveal` | 0.85, 0, 0.15, 1 | Near-still ends, a sweep between | A dramatic reveal; the fast middle hides what is passed over |
| `linear` | 0, 0, 1, 1 | Constant speed | Loops, and clips cut mid-move |
| `rack` (default for `--rack-to`) | 0.35, 0, 0.65, 1 | Soft in and out | Focus pulls |

Or give four handles: `--ease 0.3,0,0.2,1`.

- **Give the ramps time.** A quarter to a third of the clip should be easing in and out. With `gentle` that is built in; it is why short clips of long moves look rushed. Lengthen `--seconds` before steepening the curve.
- **No overshoot.** Handles outside 0..1 on the y axis (bounce, elastic) rock the camera past the plane of focus; the script refuses them.
- **One curve for everything in the clip.** Travel, push and focus share `--ease`, so focus never drifts off the subject mid-ramp.
- **A little more depth of field while moving.** Rigs stop down for a move so the subject stays readable. Here: `--band 1.1` or a stop higher on `--f-stop` on a tracking shot if the subject is hard to follow.

## Speed

| `--speed` | Reads as | Use for |
|---|---|---|
| 1 | Real time | Long flows; rarely right for a close-up |
| 0.5 | Unhurried (default) | Most UI beats: a menu opening, a row arriving, a toggle |
| 0.25 | Slow motion | A single transition worth studying: a spring, a morph, a check drawing in |
| 0.1 | Very slow | One gesture, two or three seconds of clip; only if the motion has detail to show |

At slow speeds a scene's easing is on display. Motion that stepped or popped at real time is now obvious; fix it in the scene. For a Stageshow stage, its `film.mjs --gate` finds those before you roll.

## Output

`.mp4` is H.264 at high quality, yuv420p, fast-start: for the web and for sharing. `.mov` is ProRes 422 HQ: for an editor. `.webm` is VP9. A folder name gives numbered PNG frames and needs no ffmpeg. Dark gradients band under video compression; the grain is what prevents it, so don't set `--grain 0` for a clip. `--size` and `--scale` set the frame (even dimensions are enforced); `--fps 60` doubles the render time for smoother slow pans.

`--poster <file>` writes one frame as a still, the last by default (`--poster-at <seconds>` for another). Choose the frame that tells the story alone: the result on screen, nothing mid-change.

Beside the clip the script writes `<name>.sheet.jpg`: twelve frames across the clip with clip time and scene time. **Read the sheet before the clip**: it shows whether the story is in the window you rolled (did the beat finish? did it start too early?), whether focus held, and where the drift ends up. Then watch the clip itself; a sheet can't show a stutter.

## With Stageshow

```sh
# in the Stageshow folder
npm install && npm run dev                      # serves http://stageshow.localhost:1355
# in this folder
node scripts/roll.mjs 'http://stageshow.localhost:1355/?capture=dark-hero' \
  --plane .ss-stage --focus-at 300,172 --travel 330,0 --zoom 4.2 --dpr 5 \
  --start-at deploy --seconds 7 --speed 0.5 \
  --out shots/deploy.mp4 --poster shots/deploy-poster.jpg
```

- Use the `?capture=<example>` route (the scene alone on native clocks), never the viewer page, which wraps it in an iframe with its own clock.
- `--plane .ss-stage` makes the stage the surface. Its design size is small, so `--zoom` 2.5 to 4 and `--dpr` 4 to 6.
- Find a subject with the stage's own hooks: `[data-target="<name>"]` marks what its cursor touches. Use `--start-at` with the script's `act.mark()` names (`grep "mark(" examples/<name>/index.tsx`).
- The stage loops. Roll one pass, from the beat that starts the story to the hold after the payoff, and stop before the reset.
- The stage's drawn cursor is part of the capture and is filmed with it. In a close-up it can cross the subject; choose a window of the script where it has done its work, or a stage without one.
- Prove the stage first with Stageshow's own gate. Lensshot magnifies and slows whatever is there.

## Motion blur

`--shutter N` is the shutter angle in degrees: `0` (the default) makes every frame an instant, `180` holds the shutter open for half of each frame's time, as a film camera does. Each frame is then the average of `--shutter-samples` instants (default 8) across the exposure, of the camera's move and of the scene's own motion, so the clip takes about that many times longer to render. Leave it off for the slow moves this skill is for, where it changes nothing you can see; turn it on for a fast move (`--ease reveal`, a long `--travel` in a short clip), where sharp frames strobe. With `--clock real` only the camera's move is blurred. The lens lab previews it with its Motion blur checkbox and writes `--shutter 180` into the line.

## A move between two keyframes

`--end-focus-at x,y`, `--end-at fx,fy`, `--end-zoom`, `--end-distance` and `--end-f-stop` are the last keyframe of a move whose first is the shot's own framing. The camera travels from one to the other along `--ease`: the focus point and its place in the frame move in a line, zoom, lens distance and f-stop by ratio. `--end-tilt`, `--end-pan` and `--end-spin` turn the camera on the way, `--end-key` and `--end-vignette` change the light, and `--end-layer "<selector>@<px>"` is the height a `--layer` of the same selector ends at (`--layer` takes `@0` for one that starts flat). Give only what changes; `--end-f-stop` needs `--f-stop` for the start. This is the one move in which the angle may change, and only because both ends were set by hand: keep the turn small, a few degrees reads as a camera settling, a large one as the UI spinning. They do not combine with `--travel`, `--rack-to` or `--drift`.

The lens lab writes both ends: `node scripts/lab.mjs <source>`, set the start and the end keyframe on the page's timeline, play or drag through the move, copy the line onto `roll.mjs` with the same source and viewport. The preview runs the same interpolation, so the clip follows it.
