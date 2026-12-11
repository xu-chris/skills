# Verify

The gate judges geometry. These are for your eyes, on the image at full size and again at the size it will be shown.

## Read the image

Open the file. Then, in order:

1. **What do you look at first?** It should be the subject. If it is something else (a colored pill in the blur, a bright avatar, the vignette's edge), that thing is winning: reframe so it leaves the frame, or lower its part of the lens.
2. **Can you say where the subject lives?** Name the app area and how the subject got there, from the image alone. If not, the context is missing: keep the trigger or header sharp (`--with`), or pull back.
3. **Is the subject readable where it counts?** Every word in the focus area, at the shown size. Its far corners are meant to soften a little; if words you need are going soft, widen the area (`--oval`).
4. **Is anything sharp that shouldn't be?** A second crisp thing at the subject's depth competes with it. Move the subject (`--at`), change the look so that thing falls outside the band, or raise `--edge`.
5. **Does the blur fall off, or switch?** Blur should grow steadily away from the focus area, with no visible ring where it starts and no patch of blur that follows an element's outline instead of the lens.
6. **Does the popover sit right?** Its shadow is broad and soft and reads as depth, not as a dark smudge or a hard outline. If it was lifted, look at the edge the lift uncovered: a featureless band there means the lift is too high.
7. **Is the frame full?** Ground in at most one corner. The UI runs off the other edges.
8. **Is it still the product?** Squint: if it could be any dark app, the crop lost what made it this one. Pull back or re-aim until one recognizable structure (the sidebar, the board's columns) is in the soft part of the frame.
9. **At 100%:** no banding in the dark gradient (raise `--grain` a little), no streaks under a lifted element, text in the focal band crisp rather than upscaled (`soft source:`).

## You see, you do

| You see | You do |
|---|---|
| Too much of the subject is soft | `--oval` up (1.4 holds it whole), or `--aperture` down |
| The subject looks cut out and pasted on | `--oval` down toward 0.7 so its edges soften |
| What explains the subject is mush | `--with <selector>`; or `--oval` up, `--edge` down |
| The neighbors are too readable; the subject doesn't lead | `--aperture` up, `--edge` up, `--oval` down |
| The UI floats in black | `--zoom` up; `--at` toward the UI; a larger `--viewport` |
| The subject is cut | `--zoom` down or `--at`; `--bleed` only if it is a row or panel |
| The sharp text looks enlarged, fuzzy | `--dpr` up to what `soft source:` says |
| Corners too dark, or dirty on a light UI | `--vignette` down; light UIs 0.3 or less, with `--ground` matched |
| A smooth band or block beside a lifted popover | `--lift 0` (the default), and let `--shadow` carry the depth |
| The popover looks flat on the page | `--shadow` up, `--shadow-spread` up |
| A visible edge where the capture ends | `--ground` to the page's color; or make the edge a window with `--plane` and `--radius` |
| It reads as an effect | Reset the lens flags to defaults; fix the framing instead |
| (clip) The beat is cut off, or starts mid-way | `--seconds`, `--start-at`, `--delay`; check the sheet's scene times |
| (clip) Motion pops at slow speed | Fix the scene's easing; it was always there |
| (clip) Dark areas shimmer in blocks | Keep `--grain` at or above the default; use `.mov` for an editor |

## Hand over

With the image or clip, say:

- The command that made it, so it can be re-shot when the UI changes.
- The source and its state (URL, what was clicked, which storage file; or the faux UI's path).
- What the gate printed, and for each line left standing, why it is intended.
- What you did not check: other aspect ratios, the light theme, the clip watched end to end.
