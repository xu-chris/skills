# The look

What makes the shot read as a photograph of a product rather than a screenshot with a filter. Each part has a job; when one is missing or overdone the shot fails in a recognizable way.

## Anatomy

**The angle.** The UI is a physical surface seen from above and to one side. Two rotations do most of it: tipped back (`--tilt`, 45 to 60°) so the surface recedes, and spun in its own plane (`--spin`, 20 to 30° either way) so its lines run diagonally across the frame. The diagonal is what makes it a product shot: horizontal text is a screenshot, diagonal text is an object. `--pan` turns it about the vertical instead, for depth that runs left to right. `--distance` is the lens: lower is wider and more dramatic (near things loom), higher is flatter and calmer.

**The subject.** One element, in focus, large. Its text should be the largest text in the frame. If it is a popover, menu, dialog or card that sits over the page, it gets a broad shadow that sets it above the surface. If it is part of the page (a row, a line, a control), it stays in the plane and focus alone picks it out.

**The focus area.** Focus is an oval in the frame, laid over the subject, round or elongated as the subject is. Inside it everything is sharp whatever its depth. It is drawn a little inside the subject's bounding box (`--oval`, default 0.8 of it), so the subject's far corners and edges soften slightly: that is what embeds a popover in its background instead of leaving a crisp cut-out on a blurred page. The reference shots measure the same way: the sharp region is an elongated oval near the middle, about a tenth to a sixth of the frame.

**Depth of field.** Outside the oval the lens is wide open: blur grows with distance from the focal plane, nearer and farther alike (`--aperture`), fading in over the oval's rim so there is no step. The blur is a disc, as a lens draws it, with a softened rim so thin type doesn't double.

**Depth by shadow.** A popover, menu or dialog stays exactly where the page drew it and throws a broad, dark, soft shadow onto the surface (`--shadow`, `--shadow-spread`). That shadow, wider and darker than a UI would ship with, is what makes it read as sitting above the page; the reference shots do the same. Raising the element off the surface (`--lift`) adds parallax but uncovers a strip of surface the capture never saw, which shows as a smooth band beside it: keep it at 0, or small. `--under N` adds a pool of blur around the element; off by default, because it reads as a smudge.

**Field blur.** Blur that grows with distance from the focus area regardless of depth (`--edge`). It softens what lies beside the subject at the subject's own depth, which depth of field alone would leave razor sharp across the whole frame.

**Context.** What the subject needs beside it to be understood is brought into the focus area (`--with`): the oval stretches and slides until that element's center is inside its sharp part. The button a menu hangs from, a column header. One or two things; each one pulls focus away from the far side of the subject.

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

Two departures from a real lens, both on purpose. The focus area is an oval in the frame rather than a plane in space (a product shot wants its subject sharp, not one line across it), with the thin-lens falloff taking over outside it. And a real lens sums rays over its whole aperture, so a blurred foreground edge is partly see-through; a lifted layer is gathered and laid over the surface with soft coverage, which gives that edge, but nothing here can see behind what the capture shows.

## Looks

`--sheet` renders all of them for your subject. Pick by where the rest of the UI is: the surface should run away from the subject into its fullest part.

| Look | Angle | Reads as | Use when |
|---|---|---|---|
| `rise` | tilt 52, spin -26 | The classic: lines climb to the right, the surface falls away up and left | The subject is in the upper-left half of the UI, with content below and right of it |
| `fall` | tilt 50, spin 22 | Its mirror: lines fall to the right | The subject is in the upper-right half; or a row whose left end matters most |
| `low` | tilt 61, spin -31, closer lens | Grazing: a thin band of focus, a long blur | A single line or control; a dramatic close-up. Needs a high `--dpr` |
| `desk` | tilt 36, pan 6, spin -12 | Gentle: most of the UI legible | The surroundings matter almost as much as the subject; docs and changelogs |
| `side` | tilt 26, pan -34, spin 7 | Turned, not tipped: depth runs left to right | Two things side by side, one in focus; a card beside a list |
| `flat` | no angle | Focus and vignette only | A straight-on shot that still needs one thing picked out |

Any flag overrides its part of the look: `--look rise --spin -18` is rise, turned less.

## Lens settings by intent

| You want | Set |
|---|---|
| Only the subject readable, everything else atmosphere | `--aperture 10 --edge 9` |
| The subject and its immediate neighbors readable | `--aperture 5 --edge 3 --oval 1` |
| The subject held sharp corner to corner | `--oval 1.4` |
| A tight pool of focus on the middle of the subject | `--oval 0.5` |
| Near-black corners, a pool of light | `--vignette 0.8 --vignette-start 0.25` |
| A pool of blur beneath a lifted element | `--under 4 --under-reach 240` |
| More depth | `--shadow 0.85 --shadow-spread 60` |
| Real parallax under a popover | `--lift 10` (check the band it uncovers) |
| A light UI | `--light --ground <page color> --vignette 0.25 --shadow 0.3` |

## Framing

- **Close.** The subject spans about half of the frame, as in the reference shots; a macro goes closer still. The UI runs off at least two edges.
- **Off-center, toward the UI.** Put the subject where the frame fills best: if the UI extends below and right of it, place it up and left of center (`--at 0.42,0.4`). Empty ground belongs to at most one corner.
- **Whole or clearly bleeding.** A lifted element is shown whole, with air. A long row may run off an edge; then it should run off decisively, not by a sliver.
- **Sized for the destination.** `--size` is the frame in CSS px and its aspect ratio; `--scale` multiplies it. A hero is 16:10 or wider; a changelog image often 4:3; a square for social. Re-frame per ratio; don't crop one shot into another.
