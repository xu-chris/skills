# Bad and good, side by side

`teaching/` holds the same subject shot wrong four ways, and once right. A rule is easy to agree with and easy to skip; the pair is harder to ignore. Open the bad one beside `teaching/good.jpg` when a shot feels off and you can't say why. The bad ones are for diagnosis, never a starting point.

| File | What went wrong | What the gate says | The fix |
|---|---|---|---|
| `no-subject.jpg` | The lens was pointed at the middle of the screen. Nothing was chosen, so the eye wanders to whatever is sharpest, here a stretch of list and code | Nothing: it passes. Only you can see this one | Name one element and focus it |
| `cut.jpg` | Too close: the popover is cut by the frame and its footer runs out of focus | `subject:` unless `--bleed` was passed to silence it | Lower `--zoom` until the subject is whole. `--bleed` is for rows, not popovers |
| `adrift.jpg` | Too far: the UI floats in the frame like a card on a table | `ground:` | Raise `--zoom`; let the UI run off the edges |
| `costume.jpg` | Tilt, aperture, vignette and grain all turned up. It reads as an effect; the product is gone | `ground:` and `soft subject:` | Go back to the defaults and change one thing |
| `good.jpg` | One subject, whole, with the button it opened from; the list behind it still reads as the product | passes | |

All five were shot from `examples/tideway/index.html` with `--focus '[data-lens=guard]'` (the one without a subject with `--focus-at` at the middle of the page), through the band of focus every shot uses.

When you correct a shot for a reason that is not in this skill, add the reason: a line under "What goes wrong every time" in `SKILL.md`, or a pair here. Every later shot then gets it for free.
