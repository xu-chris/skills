# Notices

- `scripts/clock.mjs` follows the design of the holdable clock in Stageshow's `kit/clock.ts` (MIT, Benji Taylor): pass through until frozen, then step timers, animation frames and CSS/Web Animations by hand. Rewritten here as a self-contained injected script.
- `scripts/browser.mjs` is adapted from Stageshow's `scripts/browser.mjs` (MIT).
- The rounded-box distance function in `scripts/lens.mjs` is Inigo Quilez's `sdRoundBox` (https://iquilezles.org/articles/distfunctions2d/, MIT).
- The idea of driving a lens blur from signed distance fields in a fragment shader owes to Guillaume Lanier's "Shape Lens Blur Effect with SDFs and WebGL" (Codrops, 2024). No code is taken from it.
- The look is the one product teams such as Linear use for feature imagery. The bundled example UI ("Tideway") and all renders are original.
