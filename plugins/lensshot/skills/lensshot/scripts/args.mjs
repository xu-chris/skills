// Flags shared by shoot.mjs (a still) and roll.mjs (a clip), and the step that
// turns them plus a measured page into one resolved shot.

import { readFileSync } from 'node:fs'
import { DEFAULTS, LOOKS, PX_MM, autoZoom, lookFor } from './optics.mjs'
import { MAX_LAYERS } from './lens.mjs'

export const SHARED_HELP = `
Source (a URL, a local .html file, or a .png/.jpg/.webp capture)
  --viewport WxH     browser viewport in CSS px (default 1440x900)
  --dpr N            capture pixels per CSS px (default 4 for a still, 2 for a
                     clip). For an image source: the pixel ratio it was taken at
                     (default 2)
  --plane <sel>      the element to tilt (a window, a stage, a panel) instead of
                     the whole viewport
  --radius N         corner radius of the plane, in CSS px (default: the plane
                     element's own, else 0)
  --dark | --light   emulate prefers-color-scheme (default dark)
  --wait-for <sel>   wait for this element before shooting
  --wait N           then wait N ms more (default 300)
  --click <sel>      click this first (repeatable, in order): open the menu
  --hover <sel>      hover this last, and keep the pointer there
  --hide <sel>       hide before shooting (repeatable): cookie bars, chat bubbles
  --storage <file>   a Playwright storage-state JSON, to shoot a signed-in app
  --prepare <file>   a module whose default export is async (page) => {}, run
                     after load: any setup the flags above can't express

Focus (one of)
  --focus <sel>      the element in focus. First visible match
  --focus-text "…"   the smallest visible element containing this text
  --focus-at x,y     a point, in CSS px from the plane's top-left
  --rect x,y,w,h[,r] the subject's box by hand (an image source has no DOM)

Depth
  --lift N           raise the focus element N px off the plane, toward the
                     lens: it shifts against the surface and throws a shadow.
                     Default 24 for a popover, menu or dialog, 0 for an
                     element in the page's flow; --lift 0 leaves a popover
                     where the page drew it.
                     On a page the surface beneath is captured on its own;
                     on a plain image the uncovered strip is filled in
                     smooth, so keep the lift small there
  --layer "<sel>@N"  float another element N px above the plane (repeatable):
                     a second card, a toast. Lower than --lift
  --with <sel>       context the focus area should reach (repeatable): what
                     makes the subject make sense. The band of focus deepens
                     to take in its center. A popover's trigger is included
                     automatically when the page marks it (aria-expanded="true"
                     or aria-controls); pass --with for one it doesn't

Output
  --for <name>       size the output for where it goes: ig-portrait, ig-tall,
                     ig-square, ig-story, ig-reel, li-post, li-portrait,
                     tw-post, og, hero, vertical, yt-thumb and more
                     (--for list prints all). Several, comma-separated,
                     render one file each, named <out>-<name>. Vertical sizes
                     place the subject clear of the platform's own interface
                     unless --at says otherwise. Replaces --size and --scale

Camera
  --look <name>      rise, fall, low, desk, side, even, straight for a landscape frame; column,
                     aisle, over for a tall one. Default: rise, or column when
                     the frame is taller than wide
  --tilt N           degrees tipped back, top away from the lens
  --spin N           degrees turned in its own plane; negative climbs to the right
  --pan N            degrees turned about the vertical; one side nearer
  --distance N       lens distance in px: lower is a wider, more dramatic lens
  --zoom N           size of the UI at the focus point (default: the focus
                     element spans about 40% of the frame)
  --at fx,fy         where the focus point sits in the frame, 0..1 (default 0.5,0.5)
  --isolated         the subject stands alone in the dark on purpose: a few
                     controls or one panel with empty surface or ground around
                     them, as an opening or a breather shot in a film. The gate
                     then allows an emptier frame (ground:, bare:) but still wants
                     the subject whole, sharp and at least a seventh of the width.
                     Use with --key, so the emptiness is darkness and not grey
  --bleed            the focus element may run off the frame. Assumed for a wide
                     element in the plane (a table row); a lifted one is kept whole

Lens
  --f-stop N         the aperture, as on a camera: 1.4 wide open, 2.8, 5.6, 11
                     nearly everything sharp. The blur is that of a thin lens on
                     a full-frame sensor, with a px of the UI ${PX_MM}mm wide: it grows
                     with distance from the focal plane and with magnification,
                     so a closer shot is shallower at the same stop. Default:
                     solved from --band. The log prints the lens (focal length,
                     f-stop, subject distance, depth of field)
  --band N           with no --f-stop: how much of the subject the depth of
                     field holds. The lens is sharp where the surface meets its
                     focal plane: a strip right across the frame at the
                     subject's depth. The stop is chosen so the subject's far
                     corners, scaled by this, only just soften: 1 holds the
                     whole subject, the default ${DEFAULTS.band} lets its corners go a
                     little soft, 0.4 keeps only its middle sharp (a wider
                     aperture, more blur everywhere else)
  --aperture N       the same in the lens's own unit: blur px per 100px of depth
                     (overrides --f-stop; 0 turns depth of field off)
  --edge N           blur added toward the far ends of the frame whatever the
                     depth, px (default ${DEFAULTS.edge}; not something a lens does)
  --under N          extra blur of the UI beneath a lifted element, px (default
                     ${DEFAULTS.under}: none), fading over --under-reach px (default ${DEFAULTS.reach})
  --max-blur N       cap on any blur, px (default ${DEFAULTS.maxBlur})

Finish
  --key N            0..1 a key light on the subject: the band of focus is lit in
                     full and the surface falls into the dark with distance from
                     it, so darkness isolates the subject and the blur can stay
                     mild (default ${DEFAULTS.key}; 0.5 to 0.8 on a dark UI for the low-key
                     film look; leave at 0 on a light UI)
  --vignette N       0..1 darkening toward the corners (default ${DEFAULTS.vignette}, a light
                     falloff; 0.7 and up is the dramatic, near-black corner)
  --vignette-start N where it begins, 0 center .. 1 corner (default ${DEFAULTS.vignetteStart})
  --ground <hex>     color past the UI's edge (default ${DEFAULTS.ground}; match the page)
  --shadow N         0..1 darkness of the shadow under a popover or lifted
                     element (default ${DEFAULTS.shadow}; about 0.3 on a light UI). The shadow
                     is what gives it depth
  --shadow-spread N  how far that shadow reaches, px (default ${DEFAULTS.spread}): broad and soft
  --grain N          film grain, 0..0.08 (default ${DEFAULTS.grain}); it also dithers
                     dark gradients, so keep a little`

const SHARED_VALUES = ['for', 'out', 'viewport', 'dpr', 'plane', 'radius', 'wait-for', 'wait', 'click', 'hover', 'hide', 'storage', 'prepare', 'focus', 'f-stop', 'focus-text', 'focus-at', 'rect', 'lift', 'layer', 'with', 'look', 'tilt', 'spin', 'pan', 'distance', 'zoom', 'at', 'aperture', 'band', 'edge', 'shadow-spread', 'under', 'under-reach', 'max-blur', 'vignette', 'vignette-start', 'key', 'ground', 'shadow', 'grain', 'size', 'scale', 'taps']
const SHARED_FLAGS = ['dark', 'light', 'bleed', 'isolated', 'gate', 'help', 'json']
const REPEAT = new Set(['click', 'hide', 'layer', 'end-layer', 'with'])

/**
 * Output sizes by where the picture goes: exact pixels, plus where the subject
 * should sit when the platform draws its own interface over the frame.
 * Platforms change these; the notes say what each was chosen for.
 */
export const SIZES = {
  // Instagram
  'ig-portrait': { px: [1080, 1350], note: 'Instagram feed, 4:5: the safe portrait for scheduled posts and ads' },
  'ig-tall': { px: [1080, 1440], note: 'Instagram feed, 3:4: matches the profile grid uncropped' },
  'ig-square': { px: [1080, 1080], note: 'Instagram feed, 1:1' },
  'ig-landscape': { px: [1080, 566], note: 'Instagram feed, 1.91:1' },
  'ig-story': { px: [1080, 1920], at: [0.5, 0.44], note: 'Instagram story, 9:16; subject kept clear of the top 14% and bottom 20%' },
  'ig-reel': { px: [1080, 1920], at: [0.5, 0.4], note: 'Instagram reel, 9:16; subject kept above the caption and buttons (bottom 35%)' },
  // LinkedIn
  'li-post': { px: [1200, 627], note: 'LinkedIn landscape post and link preview, 1.91:1' },
  'li-square': { px: [1080, 1080], note: 'LinkedIn feed and carousel slide, 1:1' },
  'li-portrait': { px: [1080, 1350], note: 'LinkedIn feed and carousel slide, 4:5: the most feed height' },
  'li-video': { px: [1920, 1080], note: 'LinkedIn video, 16:9' },
  'li-vertical': { px: [1080, 1920], at: [0.5, 0.42], note: 'LinkedIn vertical video, 9:16: the full-screen video feed on phones' },
  'li-banner': { px: [1584, 396], at: [0.6, 0.5], note: 'LinkedIn personal cover, 4:1; subject right of the profile photo' },
  // Twitter (X)
  'tw-post': { px: [1200, 675], note: 'Twitter (X) in-feed image, 16:9' },
  'tw-square': { px: [1080, 1080], note: 'Twitter (X) in-feed image, 1:1' },
  'tw-card': { px: [1200, 628], note: 'Twitter (X) link card, 1.91:1' },
  'tw-header': { px: [1500, 500], at: [0.6, 0.5], note: 'Twitter (X) profile header, 3:1; subject right of the profile photo' },
  'tw-video': { px: [1280, 720], note: 'Twitter (X) video, 16:9' },
  // Video platforms and other networks
  vertical: { px: [1080, 1920], at: [0.5, 0.42], note: 'TikTok, YouTube Shorts and any 9:16 video' },
  'yt-thumb': { px: [1280, 720], note: 'YouTube thumbnail, 16:9' },
  'fb-post': { px: [1200, 630], note: 'Facebook link and feed image, 1.91:1' },
  pin: { px: [1000, 1500], note: 'Pinterest pin, 2:3' },
  threads: { px: [1080, 1350], note: 'Threads and Bluesky portrait post, 4:5' },
  // Web
  docs: { px: [1600, 1000], note: 'Changelog or docs image, 8:5' },
  og: { px: [1200, 630], note: 'Open Graph link preview (og:image), 1.91:1' },
  hero: { px: [2400, 1500], note: 'Web hero, 8:5, sharp at 1200px wide on a 2x screen' },
  'hero-wide': { px: [3200, 1800], note: 'Web hero, 16:9, sharp at 1600px wide on a 2x screen' },
  hd: { px: [1920, 1080], note: 'Full HD, 16:9: slides and video' },
  '4k': { px: [3840, 2160], note: '4K UHD, 16:9' },
}

// The x- names still work
for (const name of Object.keys(SIZES)) if (name.startsWith('tw-')) Object.defineProperty(SIZES, name.replace('tw-', 'x-'), { value: SIZES[name], enumerable: false })

/** Lines for --for list. */
export const sizeList = () => Object.entries(SIZES).map(([name, s]) => `  ${name.padEnd(13)} ${`${s.px[0]}x${s.px[1]}`.padEnd(10)} ${s.note}`).join('\n')

/**
 * --for with several names renders each in turn: the script runs itself once
 * per size, the output named <out>-<size>.<ext>. Returns true if it did.
 */
export async function fanOut(o, tool, script, argv, fallbackOut) {
  if (o.for === 'list') { console.log(sizeList()); process.exit(0) }
  if (!o.for || !o.for.includes(',')) return false
  const { spawnSync } = await import('node:child_process')
  const { fileURLToPath } = await import('node:url')
  const names = o.for.split(',').map((n) => n.trim()).filter(Boolean)
  for (const n of names) if (!SIZES[n]) fail(tool, `unknown --for ${n}; see --for list`)
  const out = o.out ?? fallbackOut
  const dot = out.lastIndexOf('.') > out.lastIndexOf('/') ? out.lastIndexOf('.') : out.length
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--for' || argv[i] === '--out') { i++; continue }
    rest.push(argv[i])
  }
  let failed = 0
  for (const n of names) {
    console.log(`\n== ${n}: ${SIZES[n].px.join('x')}`)
    const r = spawnSync(process.execPath, [fileURLToPath(script), ...rest, '--for', n, '--out', `${out.slice(0, dot)}-${n}${out.slice(dot)}`], { stdio: 'inherit' })
    if (r.status) failed++
  }
  process.exit(failed ? 1 : 0)
}

/** Parse argv. Unknown flags and missing values exit 2 with the reason. */
export function parse(argv, tool, values = [], flags = []) {
  const valueSet = new Set([...SHARED_VALUES, ...values])
  const flagSet = new Set([...SHARED_FLAGS, ...flags])
  const o = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) { o._.push(a); continue }
    const name = a.slice(2)
    if (flagSet.has(name)) { o[name] = true; continue }
    const v = argv[i + 1]
    // A negative number is a value, not a flag
    if (!valueSet.has(name) || v === undefined || (v.startsWith('--') && Number.isNaN(Number(v)))) {
      console.error(`${tool}: unknown option or missing value: ${a}`)
      process.exit(2)
    }
    if (REPEAT.has(name)) (o[name] ??= []).push(v)
    else o[name] = v
    i++
  }
  return o
}

const fail = (tool, message) => {
  console.error(`${tool}: ${message}`)
  process.exit(2)
}
const num = (tool, o, name, fallback, { min = -Infinity, max = Infinity } = {}) => {
  if (o[name] === undefined) return fallback
  const n = Number(o[name])
  if (!Number.isFinite(n) || n < min || n > max) fail(tool, `invalid --${name}: ${o[name]}`)
  return n
}
const list = (tool, o, name, sep, count) => {
  const parts = String(o[name]).split(sep).map(Number)
  if (!count.includes(parts.length) || parts.some((n) => !Number.isFinite(n))) fail(tool, `invalid --${name}: ${o[name]}`)
  return parts
}

/** What to open and how. */
export function sourceOptions(o, tool, { dpr, focusOptional = false }) {
  const source = o._[0]
  const image = /\.(png|jpe?g|webp)$/i.test(source.split('?')[0]) && !/^https?:/.test(source)
  const [vw, vh] = o.viewport ? list(tool, o, 'viewport', 'x', [2]) : [1440, 900]
  const layers = (o.layer || []).map((spec) => {
    const cut = spec.lastIndexOf('@')
    const z = Number(spec.slice(cut + 1))
    if (cut < 1 || !Number.isFinite(z) || z < 0) fail(tool, `--layer wants "<selector>@<px>", e.g. --layer ".toast@10"; got ${spec}`)
    return { selector: spec.slice(0, cut), z }
  })
  if (layers.length > MAX_LAYERS - 2) fail(tool, `at most ${MAX_LAYERS - 2} --layer elements`)
  if (o.dark && o.light) fail(tool, '--dark and --light are opposites')
  const focusKinds = ['focus', 'focus-text', 'focus-at', 'rect'].filter((k) => o[k] !== undefined)
  if (!focusOptional && !focusKinds.length) fail(tool, 'nothing to focus on: pass --focus <selector>, --focus-text "…", --focus-at x,y or --rect x,y,w,h')
  if (image && (o.focus || o['focus-text'] || layers.length || o.with)) fail(tool, 'an image has no elements to select: use --rect x,y,w,h[,radius] or --focus-at x,y')
  const rect = o.rect ? list(tool, o, 'rect', ',', [4, 5]) : null
  return {
    source,
    image,
    viewport: { width: vw, height: vh },
    dpr: num(tool, o, 'dpr', image ? 2 : dpr, { min: 0.5, max: 8 }),
    scheme: o.light ? 'light' : 'dark',
    plane: o.plane ?? null,
    waitFor: o['wait-for'] ?? null,
    wait: num(tool, o, 'wait', 300, { min: 0 }),
    click: o.click || [],
    hover: o.hover ?? null,
    hide: o.hide || [],
    storage: o.storage ?? null,
    prepare: o.prepare ?? null,
    focus: o.focus ?? null,
    focusText: o['focus-text'] ?? null,
    focusAt: o['focus-at'] ? list(tool, o, 'focus-at', ',', [2]) : null,
    rect: rect && { x: rect[0], y: rect[1], w: rect[2], h: rect[3], r: rect[4] ?? 0 },
    lift: o.lift === undefined ? null : num(tool, o, 'lift', 0, { min: 0, max: 400 }),
    layers,
    keep: o.with || [],
  }
}

/** Camera, lens and frame from the flags alone (no page needed). */
export function shotOptions(o, tool, { size, scale }) {
  // --for names the output in pixels. The frame it is composed in keeps its
  // long side at 1600, so framing and zoom mean the same at every size
  const preset = o.for === undefined ? null : SIZES[o.for]
  if (o.for !== undefined && !preset) fail(tool, `unknown --for ${o.for}; see --for list`)
  if (preset && (o.size || o.scale)) fail(tool, '--for sets the output size; drop --size and --scale, or drop --for')
  if (preset) {
    scale = Math.max(...preset.px) / 1600
    size = preset.px.map((n) => Math.round(n / scale))
  }
  const frame = o.size ? list(tool, o, 'size', 'x', [2]) : size
  // With no --look, the angle that suits the frame's shape: a tall frame gets the upright band
  const lookName = o.look ?? lookFor(frame)
  const look = LOOKS[lookName]
  if (!look) fail(tool, `unknown --look ${lookName}; one of ${Object.keys(LOOKS).join(', ')}`)
  const at = o.at ? list(tool, o, 'at', ',', [2]) : preset?.at ?? DEFAULTS.at
  const ground = o.ground ?? DEFAULTS.ground
  if (!/^#[0-9a-f]{6}$/i.test(ground)) fail(tool, `--ground wants a 6-digit hex color like #08090a; got ${ground}`)
  return {
    lookName,
    frame,
    scale: num(tool, o, 'scale', scale, { min: 0.25, max: 6 }),
    at,
    tilt: num(tool, o, 'tilt', look.tilt, { min: -80, max: 80 }),
    spin: num(tool, o, 'spin', look.spin, { min: -180, max: 180 }),
    pan: num(tool, o, 'pan', look.pan, { min: -80, max: 80 }),
    distance: num(tool, o, 'distance', look.distance, { min: 300, max: 20000 }),
    zoom: o.zoom === undefined ? null : num(tool, o, 'zoom', 1, { min: 0.1, max: 12 }),
    bleed: !!o.bleed,
    band: num(tool, o, 'band', DEFAULTS.band, { min: 0.2, max: 4 }),
    fstop: o['f-stop'] === undefined ? null : num(tool, o, 'f-stop', 2.8, { min: 0.7, max: 64 }),
    radius: o.radius === undefined ? null : num(tool, o, 'radius', 0, { min: 0 }),
    lens: {
      aperture: o.aperture === undefined ? null : num(tool, o, 'aperture', 0, { min: 0, max: 60 }),
      edge: num(tool, o, 'edge', DEFAULTS.edge, { min: 0, max: 60 }),
      under: num(tool, o, 'under', DEFAULTS.under, { min: 0, max: 60 }),
      reach: num(tool, o, 'under-reach', DEFAULTS.reach, { min: 0, max: 4000 }),
      maxBlur: num(tool, o, 'max-blur', DEFAULTS.maxBlur, { min: 0, max: 120 }),
      vignette: num(tool, o, 'vignette', DEFAULTS.vignette, { min: 0, max: 1 }),
      key: num(tool, o, 'key', DEFAULTS.key, { min: 0, max: 1 }),
      isolated: !!o.isolated,
      vignetteStart: num(tool, o, 'vignette-start', DEFAULTS.vignetteStart, { min: 0, max: 0.99 }),
      ground,
      shadow: num(tool, o, 'shadow', DEFAULTS.shadow, { min: 0, max: 1 }),
      spread: num(tool, o, 'shadow-spread', DEFAULTS.spread, { min: 0, max: 200 }),
      grain: num(tool, o, 'grain', DEFAULTS.grain, { min: 0, max: 0.2 }),
      taps: num(tool, o, 'taps', DEFAULTS.taps, { min: 10, max: 160 }),
    },
  }
}

/**
 * Fit the finish to the page, where the flags left it open: the ground takes
 * the page's own background, and a light page gets a soft shadow and a light
 * vignette (dark corners on a white UI read as dirt). Returns what it did.
 */
export function fitLensToPage(o, opt, measured) {
  const bg = measured.background
  if (!bg) return null
  const did = []
  if (o.ground === undefined) { opt.lens.ground = bg; did.push(`ground ${bg}`) }
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16))
  if ((0.3 * r + 0.59 * g + 0.11 * b) / 255 > 0.6) {
    if (o.shadow === undefined) { opt.lens.shadow = 0.35; did.push('shadow 0.35') }
    if (o.vignette === undefined) { opt.lens.vignette = 0.22; did.push('vignette 0.22') }
  }
  return did.length ? `fitted to the page: ${did.join(', ')}` : null
}

/**
 * One resolved shot from the flags and what was measured on the page.
 * `measured`: { plane:{w,h,r}, focus:{x,y}, subject:{x,y,w,h,r}|null, lift,
 *   layers:[{x,y,w,h,r,z}], keep:[{x,y,w,h}] }
 * Layers come out lowest first: the plane, then each lifted element.
 */
export function resolveShot(options, measured) {
  const subject = measured.subject
  const layers = [{ x: 0, y: 0, w: measured.plane.w, h: measured.plane.h, r: options.radius ?? measured.plane.r ?? 0, z: 0 }]
  for (const l of measured.layers) layers.push(l)
  if (subject && measured.lift > 0) layers.push({ ...subject, z: measured.lift })
  // A popover left in the plane is still a layer, a hair above it, so it throws its shadow
  else if (subject && measured.overlay) layers.push({ ...subject, z: 0.01 })
  layers.sort((a, b) => a.z - b.z)
  const zoom = options.zoom ?? autoZoom(options.frame, subject)
  return {
    frame: options.frame,
    at: options.at,
    zoom,
    tilt: options.tilt,
    pan: options.pan,
    spin: options.spin,
    distance: options.distance,
    focus: measured.focus,
    focusZ: measured.focusZ,
    subject,
    // A wide row in the plane runs off the frame as a matter of course; a lifted element is shown whole
    subjectBleeds: options.bleed || (!!subject && !(measured.lift > 0 || measured.overlay) && subject.w * zoom > 0.6 * options.frame[0]),
    band: options.band,
    fstop: options.fstop,
    aperture: options.lens.aperture,
    layers,
    keep: measured.keep || [],
    // Where the surface carries content, when the page was read for it
    ink: measured.ink ?? null,
  }
}

/** The header comment of a script, as its --help. */
export function helpFrom(url) {
  const doc = []
  for (const line of readFileSync(new URL(url), 'utf8').split('\n')) {
    if (!line.startsWith('//')) break
    doc.push(line.replace(/^\/\/ ?/, ''))
  }
  return `${doc.join('\n')}\n${SHARED_HELP}`
}
