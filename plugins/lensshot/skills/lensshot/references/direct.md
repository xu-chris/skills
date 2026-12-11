# Directing the shot

Decide everything before the first render: what the viewer should take away, where they will see it, and from those the angle, the move, the interaction shown and the length. `scripts/direct.mjs` walks this tree, watches the scene play to time the clip, checks the framing of the whole move at every size and prints the commands:

```sh
node scripts/direct.mjs page.html --story cause --focus '.amount' --then '.total' --for li-vertical,li-portrait --audience feed
node scripts/direct.mjs --stories
```

It needs two answers from you. If you can't give them, there is no shot yet.

## 1. What is the story?

One sentence, then the kind it is:

| `--story` | The sentence sounds like | Camera | Angle in a landscape frame | Angle in a tall frame | Speed, length | What to show |
|---|---|---|---|---|---|---|
| `reveal` | "Click here and this opens" | Push in, easing `settle` | rise, fall, desk | column, over, aisle | 0.5x, 6s | Start a beat before it opens, the trigger at rest. Hold the open state for the last third |
| `cause` | "Change this and that updates" | Rack focus from the cause to the effect (`--then`), camera held, landing as the effect changes | fall, rise, side | column, aisle, over | 0.5x, 8s | The action in focus, then the effect as it changes; end on the changed value |
| `read` | "It runs these checks", "your week at a glance" | Travel along it: truck for a wide run, boom for a tall one | fall, rise, desk | over, column, aisle | 1x, 7s | The UI may stay still; the camera does the reading, first item to last |
| `detail` | "Look how this toggle feels" | Held, creeping in slowly | low, rise, side | column, aisle, over | 0.4x, 6s | One gesture, from just before to just after it settles |
| `result` | "You are owed €46,310" | Push in, easing `settle` | desk, rise, fall | over, column, aisle | 0.5x, 6s | The value changing as the camera arrives; the end holds it |
| `place` | "It lives in the sidebar of every project" | Pull out | desk, side, rise | over, column, desk | 1x, 7s | Close on the feature, then its panel and navigation. No interaction |

The lengths are defaults for a page that does not move. When it does, the length comes from the scene (below).

A popover that is already open while its contents tick on or fill in is `read`, not `reveal`: nothing opens. `reveal` needs the closed state at the first frame.

Two stories in one clip is two clips. A still is the last frame of the story: the open state, the changed value, the final number, never something caught mid-change.

## 2. Where will it be seen?

**The audience** sets the temperament:

| `--audience` | It is seen | So |
|---|---|---|
| `feed` | Autoplaying, muted, between other posts | The first frame is already the picture: no lead-in, no fade. Payoff inside 3 seconds, 6 to 10 in all. A bolder lens (`--aperture 11 --vignette 0.45`) |
| `site` | Looping beside copy on a product page | Calm, nothing abrupt. Default lens |
| `docs` | In a changelog or guide, read closely | The surroundings stay legible: the desk angle first, a gentler lens (`--aperture 6 --edge 3`) |
| `deck` | On a slide, talked over | One slow move, easing `reveal`, 9 seconds |

**The shape** (from `--for`) bends the move:

- **Tall (9:16, 4:5).** The angle changes family: the camera turns on its side so the band of focus runs down the frame (`column`, `aisle`), or goes overhead (`over`). A landscape angle here leaves one sharp strip and a frame of blur. Booms read better than trucks, and a boom at `column` travels along the band, so things stay sharp as they pass. A wide subject leaves no room to travel across: hold the camera and let the UI move. A popover already fills the frame: no push.
- **Square.** Either family: the story's first landscape angle, then its first tall one. Static or a small push. Travel has little room either way.
- **Wide (16:9, 1.91:1).** The full range: trucks, rack focus between neighbours, travel with a push.
- **Banner (3:1, 4:1).** A still, of a subject that is itself wide.

## 3. Then

When the page only animates at another address (`page.html?play=1`), pass it as `--clip-source`.

**The clip is timed from the scene.** The director plays it through unseen (`scout.mjs`) and reads when the page first moves, when it has settled, and when the payoff element changes: the `--then` element, or the subject. From those:

- **Start.** If nothing happens for the first second and a half, the clip starts half a second before the first move (`--skip`).
- **Length.** A beat after the scene settles (1.4 s; 1 s for a feed), at least 4 s. If that is longer than the audience allows (10 s in a feed, 12 otherwise), the scene is played faster, not cut.
- **Rack focus.** For `cause`, focus lands on the effect at the moment it first changes (`--rack-at`).
- **Warnings.** The subject is not there on the first frame; the payoff comes later than 3 s in a feed; the effect never changes; the scene is still moving when the look-through ends.

It knows when things change, not which change your story is about. If the payoff is not the first change of the `--then` element, mark the beat in the scene (`data-mark`) and pass `--rack-at <mark>` or `--start-at <mark>` yourself.

**The framing is found for the move, not for a still.** Each size's clip gets its own search: every candidate framing is checked on the move's first, middle and last frame against the page as it is at those moments. If no framing holds for the planned move, the camera holds instead and the plan says why.

**A held camera is never dead still.** Where the plan holds the camera (a detail, a popover in a tall frame, the upright band of `column`), it still creeps in: 8% of the zoom, at constant speed over the whole clip (`--drift zoom=8% --ease linear --lock`). A frozen frame around a moving UI reads as a screen recording; a slow creep reads as a camera.

Take the angle the tool lists first; it is the story's preferred one that passes at that size. Shoot the still it prints, look at it (`verify.md`), and only then roll the clip.

When the plan fails at one size, change the subject or the surface for that size rather than forcing the same shot into every shape: the story stays, the picture may differ.
