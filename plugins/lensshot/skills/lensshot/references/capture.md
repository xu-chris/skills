# The source

The lens works from one flat capture of the UI plus the boxes of the elements that matter, measured on the live page. It never changes the page's DOM, so what you shoot is what was on screen.

## A real app or site

```sh
node scripts/shoot.mjs https://app.example.com/board --storage auth.json \
  --click '[data-testid=share]' --focus '[role=dialog]' --hide '#cookie-banner, .intercom-launcher' --gate
```

- **Signed in.** `--storage` takes a Playwright storage-state JSON (cookies and local storage). Make it once from a real sign-in: `npx playwright codegen --save-storage auth.json <url>`, sign in by hand, close the window. It holds session secrets: keep it out of the repo. Never put a password in a `--prepare` script.
- **Reaching the state.** `--click` (repeatable, in order) opens menus and tabs; `--hover` runs last and leaves the pointer there, for hover cards and tooltips; `--wait-for` waits for an element; `--wait` adds settle time. Anything else goes in `--prepare`: a module whose default export is `async (page) => {}` with the full Playwright page (type into a field, press a shortcut, scroll a pane).
- **Clutter.** `--hide` takes any selectors: cookie bars, chat launchers, dev overlays, a customer's name. It hides them (`visibility: hidden`), so layout doesn't shift.
- **Real data.** A shot is published. Check the capture for names, emails, keys and customer data; use a demo workspace, or `--hide` and `--prepare` to replace what shouldn't ship.
- **Theme.** `--dark` (default) or `--light` sets `prefers-color-scheme`. An app with its own theme switch needs it set in `--prepare` or in the stored session.
- **Viewport.** `--viewport` is the browser window in CSS px (default 1440 × 900). A larger one gives the shot more UI to fall away into; a smaller one makes a dense app's elements relatively larger.

## A faux UI

Any HTML works: a static page (`examples/tideway/index.html`), a component in a dev server, a Stageshow stage. Build it the way Stageshow teaches, with one difference: **most of this screen will be out of focus.** So:

- Fill the whole viewport with structure (sidebar, header, list, detail). Blur needs something to blur; an empty region stays an empty region.
- Put real words on the subject and what touches it. Elsewhere, plausible words are still better than gray bars: blurred text reads as text, blurred bars read as bars.
- Give the blur some color to carry: status dots, pills, a syntax-colored panel. They become the soft lights in the background.
- Mark what you will focus with a stable hook (`data-lens="guard"`), and mark a popover's trigger with `aria-expanded="true"` (and `aria-controls` pointing at the popover's id) so the focus area reaches it without being told.

For a Stageshow stage, serve its playground and shoot `?capture=<example>` with `--plane .ss-stage`. The stage's design size is small (often 760 wide), so zoom in (`--zoom 3`) and capture at a high `--dpr` (4 to 6); the gate's `soft source:` line gives the number.

## An existing screenshot

```sh
node scripts/shoot.mjs capture.png --rect 244,330,750,38,8 --lift 10 --look fall --gate
```

An image has no elements, so give the subject's box by hand: `--rect x,y,w,h[,radius]` in CSS px from the top-left (pixel coordinates divided by `--dpr`, which for an image is the ratio it was taken at: 2 for a Retina screenshot, 1 for a 1x one). `--focus-at x,y` focuses a point with no box. To find coordinates, open the image, or shoot it once with `--look flat --aperture 0 --edge 0 --vignette 0` and measure.

## The plane

By default the whole viewport is the surface. `--plane <selector>` makes one element the surface instead (an app window on a marketing page, a stage, a single panel); everything outside it is ground. Its own corner radius is used; `--radius` overrides it. The viewport grows to fit a plane taller than it.

## Focus

- `--focus <selector>`: the first *visible* match. A selector that matches a collapsed or hidden element first falls through to the next.
- `--focus-text "…"`: the smallest visible element containing the text. Good for real apps with hashed class names.
- `--focus-at x,y`: a point on the plane. No subject box, so no automatic zoom or lift.
- `--rect x,y,w,h[,r]`: a box by hand, on a page too: for something that isn't one element (three rows, part of a canvas), or a place an element is about to appear in a clip.

If the element isn't found, the script says which flag failed and stops. Usual causes: the state it lives in isn't open yet (`--click`, `--prepare`), it is inside an iframe or shadow root (shoot the frame's own URL), or it appears after a delay (`--wait-for`).

## Popovers, shadow and lift

A subject positioned over the page (fixed, or absolute with a z-index or a dialog/menu/listbox/tooltip role) is treated as a layer above the surface: it is raised 24 px toward the lens, and it throws a broad soft shadow (`--shadow`, `--shadow-spread`) on top of whatever shadow the page gave it. On a light UI use `--shadow 0.3` or so.

`--lift N` sets that height (0 leaves it where the page drew it). The shot is built background first. On a page, the surface is captured once more with the raised elements hidden, so what the lift uncovers is the real page beneath; the element itself is cut from the full capture along its border box and corner radius and laid over it. A plain image has no second capture: there the uncovered strip is filled with the smoothed color from just outside the element's edge, which shows as a featureless band beside it, wider the higher the lift, so keep `--lift` small on images. Consequences of cutting the element from the capture:

- It works on a live app and mid-animation, and on a plain image (`--rect` with `--lift`). On a page the raised elements are hidden for the length of one screenshot (`visibility: hidden`), nothing else is touched.
- Anything that sticks out of the border box (a popover's arrow, a badge on its corner) stays on the surface. Focus a wrapper that includes it, or use `--rect`.
- A translucent popover keeps the backdrop the page gave it.

`--layer "<selector>@<px>"` lifts further elements to their own heights (a toast, a second card), lower than the subject. Up to four.

## Context

A lifted popover whose trigger is a smear has lost its story: opened from where? When the page marks the trigger (`aria-expanded="true"`, or `aria-controls` naming the popover), the focus area stretches to take it in and the script prints `focus area reaches:`. Otherwise it prints a note; add `--with <selector>` for the trigger. `--with` is repeatable and works for any element on the surface: a column header over a focused cell, the title of the panel a row belongs to. Keep it to what the story needs: the oval slides toward each one, away from the subject's far side.
