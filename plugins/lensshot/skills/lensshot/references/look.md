# The look

What makes the shot read as a photograph of a product rather than a screenshot with a filter. Each part has a job; when one is missing or overdone the shot fails in a recognizable way.

## Anatomy

**The angle.** The UI is a physical surface seen from above and to one side. Two rotations do most of it: tipped back (`--tilt`, 45 to 60°) so the surface recedes, and spun in its own plane (`--spin`, 20 to 30° either way) so its lines run diagonally across the frame. The diagonal is what makes it a product shot: horizontal text is a screenshot, diagonal text is an object. `--pan` turns it about the vertical instead, for depth that runs left to right. `--distance` is the lens: lower is wider and more dramatic (near things loom), higher is flatter and calmer.

**The subject.** One element, in focus, large. Its text should be the largest text in the frame. If it is a popover, menu, dialog or card that sits over the page, it gets a broad shadow that sets it above the surface. If it is part of the page (a row, a line, a control), it stays in the plane and focus alone picks it out.

**The band of focus.** A macro lens has a flat field: its focal plane is a sheet, and a tilted surface meets that sheet along a line. What is sharp is a strip either side of that line, right across the frame. On a real table the strip's length along the depth axis is the depth of field divided by the sine of the camera's angle to the surface, so a grazing angle stretches it and a steep one thins it. Lines of equal depth are parallel on the surface, so perspective draws the strip as a trapezoid: broad where the surface is near the lens, tapering away. There is no round pool of focus in a photograph of a flat thing, and none here.

The band is sized to its subject, not to a T-stop: a UI has no millimetres to compute one from. It is as deep as the subject's farthest corner, times `--band` (default 0.8), so the subject's far corners and edges soften slightly; that is what embeds a popover in its background instead of leaving a crisp cut-out on a blurred page. Blur then grows with depth either side of the band by the thin-lens rule, and along the band there is only a slow softening toward its far ends (`--edge`).

What follows from it:

- **Things beside the subject at its depth are sharp too.** Choose the angle so the band runs through what belongs with the subject (a row's own cells, a popover and its trigger) and away from what competes with it.
- **The band's direction is the angle's.** Tipped back (`rise`, `fall`, `low`, `desk`), depth runs up the frame and the band lies across it. Turned sideways (`column`, `aisle`, `side`), depth runs across the frame and the band stands upright.
- **A rack focus needs depth between its two ends.** Two elements in the same band are both sharp; pulling focus between them changes nothing.
- **Square to the surface there is no depth and no blur.** There is no straight-on look; `over` is the gentlest.

**Depth of field.** A thin lens, computed as a camera has it: the frame is a 36mm sensor, a px of the UI is 0.2mm, so the framing fixes the magnification and the camera distance fixes the subject distance and the focal length. The f-stop (`--f-stop`) is then the only control: blur grows linearly from the focal plane on, nearer and farther alike, with no window of perfect focus. The sharp zone is a strip across the surface where it meets the focal plane, parallel-sided on the surface and tapering in the frame by perspective alone. With no `--f-stop` the stop is solved from `--band`: the widest aperture at which the subject's far corners only just soften. Every shot's log prints the lens, e.g. `lens: 87mm at f/6.3, subject at 44cm, magnification 1:4.0, depth of field 7.7mm`.

**Depth by layer and shadow.** A popover, menu or dialog in focus is a layer of its own: it sits 24 px above the surface (`--lift`), so it shifts against the page with the angle and blurs by its own distance from the focal plane, and it throws a broad, dark, soft shadow onto the surface (`--shadow`, `--shadow-spread`), wider and darker than a UI would ship with. The picture is built background first: the surface is captured on its own, without the element, so the lift uncovers the real page beneath it. `--lift 0` leaves the element where the page drew it. (On a plain image there is no surface beneath to capture, and the uncovered strip is filled in smooth: keep the lift small there.) `--under N` adds a pool of blur around the element; off by default, because it reads as a smudge.

**Field blur.** A softening toward the far ends of the band, whatever the depth (`--edge`): the middle of the band, over the subject, is the sharpest part of the picture, and its ends at the frame's sides are a little softer, as the edge of a lens's field is.

**Context.** What the subject needs beside it to be understood is brought into the band (`--with`): the band deepens until that element's center is inside its sharp part. The button a menu hangs from, a column header. One or two things; each one pulls focus away from the far side of the subject.

**Vignette.** The light falls off toward the corners, centered a little toward the subject (`--vignette`). Light by default (0.3): in the reference shots the corners keep half or more of the center's brightness. On a dark UI it can go further (0.6 to 0.8: corners near black, the subject in a pool of light); on a light UI keep it at 0.3 or less or it looks dirty.

**Ground.** The color past the UI's edge (`--ground`). Match the page's own background so the edge of the capture disappears into it; a visible edge is fine when the UI is a window, and then `--radius` rounds its corners.

**Grain.** A little film grain (`--grain`). Its real job is dithering: large dark gradients band in 8 bits without it. Leave it near the default; at 0 the vignette may show steps.

## The optics behind it

The blur follows the thin-lens model, the same one a camera obeys. A point at distance Z from a lens focused at Z0 images to a disc, the circle of confusion, of diameter

    c = A x |Z - Z0| / Z x f / (Z0 - f)

with A the aperture's diameter and f the focal length. Three things follow, and the lens does all three:

- **Blur grows with distance from the focal plane, and not evenly.** The `|Z - Z0| / Z` term makes what is nearer than the focal plane blur faster than what is farther, and makes far blur level off. On a tilted UI the edge toward the camera goes soft sooner than the edge receding from it.
- **Aperture is the control.** `--aperture` is A, expressed as blur per 100px of depth at the focal plane. Wider gives a shallower depth of field; nothing else does at a given framing.
- **Distance and focal length cancel at one framing.** Depth of field is roughly 2NCU^2 / f^2, and magnification is f / U, so if the subject stays the same size in the frame, changing the camera distance changes perspective but not depth of field. Here: `--distance` alters how strongly the surface converges; the blur at the subject stays as `--aperture` set it.

One departure from a real lens, on purpose: with no `--f-stop`, the stop is chosen for the subject (a photographer's judgement, automated), and in a clip it is re-solved as the framing changes, so a push keeps the subject held instead of going shallower as a fixed stop would. Pass `--f-stop` to hold one stop through a move.

## Looks

`--sheet` renders all of them for your subject. Pick first by the frame's shape, then by where the rest of the UI is: the surface should run away from the subject into its fullest part.

**The frame's shape decides the family.** A landscape frame suits a camera that looks along the surface: depth runs up the frame, the band of focus lies across its width, and there is width to spare for it. Put that in a tall frame and the band is a short strip across a narrow picture, with blur filling the height above and below. A tall frame wants what a photographer does for a vertical macro: turn the camera on its side, so the plane of focus stands upright and a whole column of the subject is sharp from top to bottom (`column`, `aisle`); or go overhead, nearly square to the surface, where the band is deep (`over`). With no `--look`, a frame taller than wide gets `column` and any other gets `rise`; `frame.mjs` tries the family that suits each size.

| Look | Angle | Reads as | Use when |
|---|---|---|---|
| `rise` | tilt 52, spin -26 | The classic: lines climb to the right, the surface falls away up and left | The subject is in the upper-left half of the UI, with content below and right of it |
| `fall` | tilt 50, spin 22 | Its mirror: lines fall to the right | The subject is in the upper-right half; or a row whose left end matters most |
| `low` | tilt 61, spin -31, closer lens | Grazing: a thin band of focus, a long blur | A single line or control; a dramatic close-up. Needs a high `--dpr` |
| `desk` | tilt 36, pan 6, spin -12 | Gentle: most of the UI legible | The surroundings matter almost as much as the subject; docs and changelogs |
| `side` | tilt 26, pan -34, spin 7 | Turned, not tipped: depth runs left to right | Two things side by side, one in focus; a card beside a list |
| `column` | tilt 12, pan -40, spin 3 | The camera on its side: the surface falls away to the right, the band of focus runs down the frame | A tall frame (story, reel, 4:5, 9:16 video): a popover, a list, a phone screen, sharp top to bottom |
| `aisle` | tilt 12, pan 38, spin -3 | Its mirror: the surface falls away to the left | A tall frame whose subject sits on the right of the UI |
| `over` | tilt 27, pan 4, spin -9, far lens | Overhead, as from a copy stand: a deep band, most of the UI legible | A tall or square frame where the surroundings matter; a result or a number with its panel |

Any flag overrides its part of the look: `--look rise --spin -18` is rise, turned less.

## Lens settings by intent

| You want | Set |
|---|---|
| Only the subject readable, everything else atmosphere | `--band 0.4`, or `--f-stop 2.8` |
| The subject and its immediate neighbors readable | `--band 1.2`, or `--f-stop 11` |
| The subject held sharp corner to corner | `--band 1.2` |
| A thin line of focus through the middle of the subject | `--band 0.5` |
| Near-black corners, a pool of light | `--vignette 0.8 --vignette-start 0.25` |
| A pool of blur beneath a lifted element | `--under 4 --under-reach 240` |
| More depth | `--shadow 0.85 --shadow-spread 60` |
| More or less parallax under a popover | `--lift 40`, or `--lift 10` (check the band it uncovers) |
| A light UI | `--light`; the ground, a softer shadow and a lighter vignette follow the page by themselves |

## Framing

- **Close.** The subject spans about half of the frame, as in the reference shots; a macro goes closer still. The UI runs off at least two edges.
- **Off-center, toward the UI.** Put the subject where the frame fills best: if the UI extends below and right of it, place it up and left of center (`--at 0.42,0.4`). Empty ground belongs to at most one corner.
- **Whole or clearly bleeding.** A lifted element is shown whole, with air. A long row may run off an edge; then it should run off decisively, not by a sliver.
- **Sized for the destination.** `--size` is the frame in CSS px and its aspect ratio; `--scale` multiplies it. A hero is 16:10 or wider; a changelog image often 4:3; a square for social. Re-frame per ratio; don't crop one shot into another.
