# A film of several shots

A product film is not one long clip. It is five to eight short shots, each of one thing happening, cut hard one after the other. This is how to break a film down, shoot each shot, and cut them together; and how to take an existing film apart when asked to make "something like this".

## The shape of such a film

Measured on a launch film of this kind (54 s, seven shots and an end card):

- **One event per shot.** Icons arrive one by one. A popover opens. A card swaps its text. Panels slide in. Boxes tick down a menu. A selection moves. Two people type. Nothing else happens in that shot.
- **3.5 to 9 seconds each.** Long enough for the event and a hold after it; the shortest shots are the simplest events. A clip shows `seconds x speed` of the scene, so set the length you want and derive the speed: a scene that takes 3 s of its own time, in a 6 s shot, is `--seconds 6 --speed 0.5`; one that takes 5 s is `--speed 0.85`. `--seconds fit` and the director's timing follow the scene at half speed and run long for a film: shorten them. Leave about 0.8 s before the event (the fade up, then a beat) and a second after it.
- **The camera barely moves.** Most shots hold and creep in. Two or three in the film truck slowly sideways or travel down something. The UI's motion is the event; the camera only keeps the frame alive.
- **Hard cuts, soft arrivals.** No dissolves. Each shot comes up out of the dark over about 0.4 s after the cut (`--fade-in 0.4`), which is why the cuts do not jar.
- **Dark, with light on the subject.** The surface falls into black away from what the shot is about (`--key 0.6`; 0.8 and up is very dark and costs the surroundings their last readability). Darkness isolates the subject, so the blur stays mild and a whole menu or half a list is readable.
- **Close and wide alternate.** After two close shots comes a wide one: three panels small on empty ground, or a single control with empty surface around it (`--isolated`). Then close again.
- **The UI is stripped.** Each scene shows only what its event needs. A shot of a menu is a button, its menu and a few quiet labels, not the whole app with a menu in it. Build the scene for the shot (or `--hide` what the real page has too much of).
- **The angle changes with every shot.** Seven shots of one product at one angle are boring by the third. Each shot's angle is chosen by what it shows (the table below), and no two neighbours share one: after a steep shot comes a gentler one, after text rising to the right a shot that is nearly upright or looks more from above. What holds the film together is the light, the darkness and the fade up, not the angle.
- **Close.** The camera is nearer than for a still: the subject's own text is the largest thing in the frame and the subject takes half the frame's width or more. Start from the framing `frame.mjs` or `direct.mjs` gives and raise `--zoom` by a fifth to a third while `--dry` still passes; `--distance` down (1400 to 1700) brings the camera itself closer, which steepens the perspective, for the one or two dramatic shots.
- **It ends on a card.** The logo on black, held. That is a flat title, not a lens shot: make it in an editor or as a plain page capture.

## Breaking a film down

1. **List the shots**: for each, the one event, the subject (what must be readable), and whether it is close, wide or isolated.
2. **Build or prepare one scene per shot**, each with only its event. Mark the beat with `data-mark` when it happens. A scene that needs four seconds of its own time is about right.
3. **Direct each one**: `direct.mjs <scene> --story <kind> --focus <subject> --audience film --avoid <the previous shot's look>`. That audience gives every shot the key light and the fade up, holds the camera unless the story is a read from one thing to another, and leaves out the angle the shot before used. Its timing comes from whatever moves on the page: for a shot of something that does not itself move, set `--seconds` (4 to 5) yourself. A subject that opens during the shot (a menu, a popover, a panel sliding in) is fine as `--focus`: the camera is framed and focused on where it will be, and it arrives in focus.
4. **Shoot them with the same finish, not the same angle**: the same `--key`, `--fade-in`, `--size` on every `roll.mjs` command, so they cut together; a different `--look` (or `--tilt` / `--spin`) from the shot before. `direct.mjs --avoid <previous look>` leaves the neighbour's angle out.
5. **Look at the shot list as a whole before rendering.** Two neighbours with the same subject at nearly the same size cut as a jump: change the distance by half or more between them, or put another shot between. At least one shot must be wide.
6. **Cut**: hard cuts, in order.

```sh
cd shots    # the list's paths are read relative to the list itself: bare names, from inside the folder
printf "file '%s'\n" 1-rail.mp4 2-review.mp4 3-menu.mp4 > cut.txt
ffmpeg -f concat -safe 0 -i cut.txt -c copy film.mp4
```

All clips must share size, frame rate and codec (they do when they come from the same `roll.mjs` flags).

## The wide shot and the stripped scene

A page built as a full app is too busy for the wide shot, and often for the close ones.

- **Take away what the shot is not about**: `--hide '<selector>'` removes anything from the page before it is captured. A popover that is open in the page's default state covers what lies under it; hide it for every shot that is not about it.
- **Isolated**: `--isolated` only tells the gate that emptiness is intended; it does not find the framing. Choose it by eye: the subject a third to a half of the frame wide (for a whole app or a wide panel that is `--zoom` 1.2 to 1.6; a small control needs more), with the empty part on one side, never above and below it, placed with `--at` so the surface runs off one or two sides of the frame and darkness takes the rest. A control in the UI's top-left corner with the whole app small in a corner of the frame is not isolated, it is adrift: go closer, or strip the scene.
- **Check your own framing without rendering**: `roll.mjs ... --dry` prints the scene's timing and every gate line the exact flags would fail on, in seconds. `frame.mjs` searches for a framing of its own and does not test a `--zoom` or `--at` you give it; `direct.mjs` plans at `--for` sizes (plan at `hd`; a proof at `--size 1600x900 --scale 0.6` frames the same).
- **A proof before the real render**: `--size 1600x900 --scale 0.6` frames exactly like 1600 x 900 and writes 960 x 540, four times faster. Drop `--scale` for the final.

## Directed like a car reveal

The films this imitates borrow from car reveals and tabletop product films: a dark studio, macro shots of single details, and the whole thing held back until late. What carries over to a UI:

- **Withhold, then build up.** Open on a part so close it is barely a product yet: a column of icons, an edge, one line of type. Each following shot shows a little more and a little more *use*: first composition (how it is built), then a part that reacts (a menu opens), then people working in it (typing, cursors). The widest shot comes in the middle or late, never first.
- **Three camera positions, in this order.**
  1. *Straight*: square to the UI's lines, looking down its vertical, close, travelling along it (`--look straight` with `--travel-to`). No turn at all; the surface recedes directly away. This is the opener.
  2. *From the side*: the camera looks along the surface from one side, tipped back, with little rotation in the plane (`--look even`). Lines of text stay close to level and run across the frame, so they read, and the camera can travel along them from left to right (`--drift x`). The workhorse; prefer it to a strongly rotated view, which looks dramatic but reads badly.
  3. *Dolly*: a camera that moves toward or along the subject while something happens on it (`--drift zoom=25% --ease settle`, or `--drift x=-0.15`). One or two in the film.
  Between these, the steeper looks (`rise`, `low`) for a menu or a small control.
- **Detail shots are macro.** The detail fills the frame; its texture is the point. On a UI the texture is typography: at `--zoom 3` and above, with `--dpr 4` or `5`, letterforms, a caret and a selection highlight read as material. A shot of typing or collaboration belongs here: frame it so both cursors sit in the sharp band, near each other, with the type large enough that it is plainly a live document.
- **Light reveals, not the cut.** Every shot comes up out of the dark (`--fade-in`), and the pool of light sits on the detail (`--key`). Nothing is shown evenly lit.
- **One state, running forward.** The shots are cut as one stretch of time: a rule that is ticked in shot 4 cannot be unticked in shot 5. Check which state each address shows (a page's resting state and its animated address often differ) and order the shots so the product only ever gets further along.
- **Never the same subject twice in a row.** Two neighbouring shots of one popover, one a little closer, are a jump cut whatever their angles. Put another subject between them, or make it one shot with a dolly.
- **Slow and few.** Five to eight shots, each proving one thing, slow movement, a beat of stillness before and after each event.

## Which angle for which feature

| What the shot shows | Angle | Why |
|---|---|---|
| A column of things: an icon rail, a narrow list | `straight`: square to it, close, strong perspective | The column runs up the frame and recedes; the dramatic opener |
| A popover, a card, a part that reacts | `even` | Seen from the side, lines near level: it reads, and a sideways travel follows the text |
| A menu or popover with a list in it | `rise` | Its rows read left to right, rising; the standard |
| A small menu, a single control | `low`, or `fall` if the neighbour was `rise` | A grazing angle makes a small thing monumental |
| A page of text with a card or note beside it | `desk` (gentle, more from above) | Text must stay readable across the frame |
| Several panels, the wide shot | Gentler than rise: `--tilt 46 --spin -20` | Less convergence keeps every panel's title readable |
| A document being typed in, code | `even`, macro: `--zoom 3` or more, `--dpr 5`, travelling left to right along the line | The type itself is the subject; both cursors in the sharp band |

Check each with `roll.mjs ... --dry` before rendering. `--tilt`, `--spin` and `--distance` override a look's own values one at a time.

## Which shot for which event

| Event | Subject | Camera | Notes |
|---|---|---|---|
| Things arrive one by one (icons, rows) | The first of them | `--travel-to` the last, with a small push (`--drift zoom=15%`) | The travel keeps pace with the arrivals |
| A popover or menu opens | The popover itself | Held, creeping (`--drift zoom=8% --ease linear --lock`) | It opens into focus; its trigger stays in the band |
| Something in a menu changes (ticks, a selection) | The menu | Held, creeping | Let every tick land before the cut |
| A card or value swaps | The card | Held on the card with a slow sideways slide (`--drift x=-0.08 --ease linear --lock`), placed to one side with `--at` so what it comments on fills the rest | A full `--travel-to` the card ends with the card alone and the page gone; slide a little, do not travel |
| Panels slide in | The middle panel | Wide (`--zoom` 1.3 to 1.6), `--isolated`, slow sideways slide (`--drift x=-0.15`: under a tenth of the frame is not seen), a deeper band (`--band 1.6`; `--isolated` lets the whole of it be sharp) | The wide shot of the film: every panel's title should be readable, so the band is deeper here than in a close-up |
| Nothing moves (an opener, a breather) | One control or row | Held, creeping; or one short travel along a row (`--travel` 150 to 250 px over 4 to 5 s: further is smear) | 4 seconds is enough |
| People type | The line being typed | Held, creeping, `--lock` | Focus a line, not a caret: carets move |

## Taking an existing film apart

When someone gives a film and asks for one like it, look before shooting:

```sh
ffmpeg -i film.mp4 -vf "select='gt(scene,0.02)',showinfo" -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'   # the cuts
ffmpeg -i film.mp4 -vf "fps=2,scale=480:-1,tile=6x6" -frames:v 3 sheet%d.jpg                           # two frames a second
```

Dark films hide cuts from the detector: read the sheets too. For each shot write down what happens, how long, where the subject sits at the first and last frame (the difference is the camera's move: none, a creep, a slide), what is sharp, and how much of the frame is empty. Recreate the cinematography on your own UI and your own content; do not copy another product's interface, names or logo.

Then hold your shots beside the original, frame for frame at the same size, and compare four things: how dark, how much is readable, how much is empty, how far the camera moved.
