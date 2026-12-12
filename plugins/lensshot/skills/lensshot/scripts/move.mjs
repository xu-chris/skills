// The camera's move through a clip, and a look at the scene playing before a
// single frame is drawn. roll.mjs, frame.mjs and scout.mjs share it, so what
// the finder checks is what the clip does.
//
// scout() steps the held clock through the clip's span and only measures: it
// costs a few seconds where rendering costs minutes. It reports when the page
// moves and settles, which marks it passes and when, when each watched
// element appears and changes, and the page's true state at every point, so
// the last frame of a move is judged against the page as it will be then.

import { resolveShot } from './args.mjs'
import { clockSource } from './clock.mjs'
import { camera, judge, project } from './optics.mjs'
import { openPage } from './source.mjs'

export const CLIP_VALUES = ['seconds', 'fps', 'speed', 'start-at', 'delay', 'skip', 'drift', 'travel', 'travel-to', 'rack-to', 'rack-at', 'rack-over', 'ease', 'clock', 'slow', 'fade-in', 'fade-out', 'end-focus-at', 'end-at', 'end-zoom', 'end-distance', 'end-f-stop', 'end-tilt', 'end-pan', 'end-spin', 'end-key', 'end-vignette', 'end-layer', 'shutter', 'shutter-samples']
export const CLIP_FLAGS = ['lock', 'from-load', 'no-scout']

// Easing, as motion-control rigs key it: a cubic Bezier from (0,0) to (1,1)
export const EASES = { gentle: [0.42, 0, 0.58, 1], settle: [0.25, 0.1, 0.25, 1], reveal: [0.85, 0, 0.15, 1], linear: [0, 0, 1, 1], rack: [0.35, 0, 0.65, 1] }
export const bezier = ([x1, y1, x2, y2]) => (x) => {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let [lo, hi] = [0, 1]
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (at(x1, x2, mid) < x) lo = mid; else hi = mid }
  return at(y1, y2, (lo + hi) / 2)
}

/** The clip's timing and move from the flags. `--seconds fit` is left for the scout to settle. */
export function clipOptions(o, tool, { seconds = 6 } = {}) {
  const bad = (message) => {
    console.error(`${tool}: ${message}`)
    process.exit(2)
  }
  const number = (name, fallback, min, max) => {
    const n = o[name] === undefined ? fallback : Number(o[name])
    if (!Number.isFinite(n) || n < min || n > max) bad(`invalid --${name}: ${o[name]}`)
    return n
  }
  const fit = o.seconds === 'fit'
  const c = {
    fit,
    seconds: fit ? 20 : number('seconds', seconds, 0.1, 120),
    fps: number('fps', 30, 1, 120),
    speed: number('speed', 0.5, 0.01, 4),
    delay: number('delay', 0, 0, 120000),
    skip: number('skip', 0, 0, 600000),
    slow: number('slow', 6, 1, 60),
    clockMode: o.clock ?? 'virtual',
    // The shutter angle: 0 is an instant per frame, 180 is open for half of each frame's time
    shutter: number('shutter', 0, 0, 360),
    samples: Math.round(number('shutter-samples', 8, 2, 32)),
    lock: !!o.lock,
    fadeIn: number('fade-in', 0, 0, 10),
    fadeOut: number('fade-out', 0, 0, 10),
  }
  if (!['virtual', 'real'].includes(c.clockMode)) bad(`--clock is virtual or real; got ${c.clockMode}`)
  if (fit && c.clockMode === 'real') bad('--seconds fit needs the virtual clock: it plays the scene through first to find where it settles')
  const KEYS = ['zoom', 'x', 'y']
  c.drift = {}
  for (const part of o.drift ? o.drift.split(',') : []) {
    const [key, raw = ''] = part.split('=')
    if (['tilt', 'spin', 'pan'].includes(key)) bad(`--drift ${key}: the camera does not rotate during a clip. Move it along the UI with --travel-to or --travel, or push in with --drift zoom=`)
    const percent = key === 'zoom' && raw.endsWith('%')
    const value = Number(percent ? raw.slice(0, -1) : raw)
    if (!KEYS.includes(key) || !Number.isFinite(value) || raw === '') bad(`--drift wants key=value pairs of ${KEYS.join(', ')} (zoom also as a share of --zoom: zoom=30%); got ${part}`)
    if (percent) c.driftZoomShare = value / 100
    else c.drift[key] = value
  }
  if (o.travel && o['travel-to']) bad('pass --travel-to or --travel, not both')
  c.travelBy = null
  if (o.travel) {
    c.travelBy = o.travel.split(',').map(Number)
    if (c.travelBy.length !== 2 || c.travelBy.some((n) => !Number.isFinite(n))) bad(`--travel wants dx,dy in CSS px, e.g. --travel 260,40; got ${o.travel}`)
  }
  c.travelTo = o['travel-to'] ?? null
  c.rackTo = o['rack-to'] ?? null
  c.travels = !!(c.travelBy || c.travelTo)
  if (c.travels && c.rackTo) bad('--rack-to holds the camera still; it does not combine with --travel or --travel-to')
  // Two keyframes: the shot's own framing is the first, the --end-* values the last. What an end leaves out stays as it starts
  c.end = null
  if (['end-focus-at', 'end-at', 'end-zoom', 'end-distance', 'end-f-stop', 'end-tilt', 'end-pan', 'end-spin', 'end-key', 'end-vignette', 'end-layer'].some((k) => o[k] !== undefined)) {
    if (c.travels || c.rackTo || o.drift) bad('the --end-* flags are the move: they do not combine with --travel, --travel-to, --rack-to or --drift')
    const pair = (name) => {
      if (o[name] === undefined) return null
      const xy = String(o[name]).split(',').map(Number)
      if (xy.length !== 2 || xy.some((n) => !Number.isFinite(n))) bad(`--${name} wants two numbers, x,y; got ${o[name]}`)
      return xy
    }
    const one = (name, min, max) => (o[name] === undefined ? null : number(name, 0, min, max))
    c.end = { focusAt: pair('end-focus-at'), at: pair('end-at'), zoom: one('end-zoom', 0.05, 40), distance: one('end-distance', 100, 100000), fstop: one('end-f-stop', 0.7, 64),
      tilt: one('end-tilt', -80, 80), pan: one('end-pan', -80, 80), spin: one('end-spin', -180, 180), key: one('end-key', 0, 1), vignette: one('end-vignette', 0, 1),
      // --end-layer "<selector>@<px>": the height a --layer of the same selector ends at
      layers: [].concat(o['end-layer'] ?? []).map((spec) => {
        const cut = spec.lastIndexOf('@'), z = Number(spec.slice(cut + 1))
        if (cut < 1 || !Number.isFinite(z) || z < 0) bad(`--end-layer wants "<selector>@<px>", the same selector as a --layer; got ${spec}`)
        return { selector: spec.slice(0, cut), z }
      }) }
  }
  c.easeName = o.ease ?? (c.rackTo ? 'rack' : 'gentle')
  const handles = EASES[c.easeName] ?? c.easeName.split(',').map(Number)
  if (handles.length !== 4 || handles.some((n) => !Number.isFinite(n))) bad(`--ease is one of ${Object.keys(EASES).join(', ')} or four Bezier handles x1,y1,x2,y2; got ${o.ease}`)
  if (handles[0] < 0 || handles[0] > 1 || handles[2] < 0 || handles[2] > 1) bad('--ease: x1 and x2 must be within 0..1')
  if (handles[1] < 0 || handles[1] > 1 || handles[3] < 0 || handles[3] > 1) bad('--ease: y1 and y2 must be within 0..1. A curve that overshoots rocks the camera past a thin plane of focus')
  c.ease = bezier(handles)
  if ((o['rack-at'] !== undefined || o['rack-over'] !== undefined) && !c.rackTo) bad('--rack-at and --rack-over time a rack focus; pass --rack-to <selector> with them')
  // When the pull lands: a time in the clip, or a mark the scene passes
  c.rackAt = o['rack-at'] === undefined ? null : Number.isFinite(Number(o['rack-at'])) ? { seconds: Number(o['rack-at']) } : { mark: String(o['rack-at']) }
  c.rackOver = o['rack-over'] === undefined ? null : number('rack-over', 1.5, 0.1, 120)
  if (c.rackAt?.mark && c.clockMode === 'real') bad('--rack-at <mark> needs the virtual clock, to learn when the scene reaches the mark; with --clock real pass seconds')
  setLength(c, c.seconds)
  return c
}

export function setLength(clip, seconds) {
  clip.seconds = seconds
  clip.frames = Math.max(1, Math.round(seconds * clip.fps))
  clip.step = (1000 / clip.fps) * clip.speed
}

// Counts what the page changes between two looks at it
const WATCH = '(() => { const w = { n: 0 }; window.__lensWatch = w; new MutationObserver((l) => { w.n += l.length }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }) })()'

/**
 * Open the page and bring the scene to the clip's first frame: the mark, the
 * delay, the held clock, the skip. Returns { source, page, measured }.
 */
export async function openAtStart(browser, src, o, clip, { onNote = () => {}, watch = false } = {}) {
  const virtual = clip.clockMode === 'virtual'
  const initScript = `${virtual ? clockSource(!!o['from-load']) : `window.__stageshow = { ...(window.__stageshow ?? {}), slow: ${clip.slow} }`}${watch ? `;${WATCH}` : ''}`
  const source = await openPage(browser, src, { initScript, onNote })
  const { page } = source
  const real = virtual ? 1 : clip.slow
  if (!virtual) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Animation.enable')
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / clip.slow })
  }
  if (o['start-at']) {
    await page.waitForFunction((mark) => !!document.querySelector(`[data-mark="${mark}"]`), o['start-at'], { timeout: 30000 * real, polling: 16 })
      .catch(() => { throw new Error(`the page never showed data-mark="${o['start-at']}" in 30s. Does the scene call act.mark('${o['start-at']}'), or set that attribute?`) })
  }
  if (clip.delay) await page.waitForTimeout(clip.delay * real)
  if (virtual) {
    // Held from load: let work queued for "now" (first layout, zero-delay timers) land without moving time
    if (o['from-load']) for (let i = 0; i < 4; i++) await page.evaluate(() => window.__lensClock.step(0))
    await page.evaluate(() => window.__lensClock.freeze())
    if (clip.skip) await page.evaluate((ms) => window.__lensClock.step(ms), clip.skip)
  } else if (clip.skip) await page.waitForTimeout(clip.skip * real)
  const measured = await source.measure({ ink: true })
  return { source, page, measured }
}

// Runs in the page: where each watched element is and what it says, the marks on show, what moved
function probeInPage({ selectors, plane }) {
  const out = { targets: {}, marks: [], mutations: 0, moving: 0 }
  // Its markup, boiled down: a ticked box or a swapped class changes it where the text does not
  const hash = (text) => { let h = 5381; for (let i = 0; i < Math.min(text.length, 40000); i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0; return h }
  for (const selector of selectors) {
    let el = null
    try { el = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length) ?? null } catch { el = null }
    if (!el) { out.targets[selector] = null; continue }
    const r = el.getBoundingClientRect()
    out.targets[selector] = { x: r.x + r.width / 2 - plane.x, y: r.y + r.height / 2 - plane.y, w: r.width, h: r.height, text: (el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 160), state: hash(el.outerHTML), shown: Number(getComputedStyle(el).opacity) > 0.5 }
  }
  out.marks = [...new Set([...document.querySelectorAll('[data-mark]')].map((e) => e.getAttribute('data-mark')).filter(Boolean))]
  const w = window.__lensWatch
  if (w) { out.mutations = w.n; w.n = 0 }
  // Transitions and animations that will end; a spinner that never does is not an event
  out.moving = document.getAnimations().filter((a) => a.playState !== 'finished' && a.playState !== 'idle' && Number.isFinite(a.effect?.getComputedTiming().endTime)).length
  return out
}

/** Where an element is on the plane right now (its center), or null. */
export const centerOf = async (page, selector, plane) => (await page.evaluate(probeInPage, { selectors: [selector], plane })).targets[selector]

/**
 * Play the clip's span of the scene on the held clock without drawing it.
 * `start` comes from openAtStart(..., { watch: true }). Returns the timeline:
 *   states   [{ i, m, targets, active }] every `every` frames, and the last frame
 *   marks    [{ name, i }] in the order the scene reaches them
 *   bursts   [{ from, to }] frame spans in which the page moves
 *   settle   the last frame on which anything moved (0: nothing moves)
 *   changes  per watched selector: { appears, first, last } frames (null: never)
 *   lost     how many looked-at frames had no focus element
 */
export async function scout(start, clip, { selectors = [], every = Math.max(1, Math.round(clip.fps / 10)) } = {}) {
  const { source, page } = start
  const at = []
  for (let i = 0; i < clip.frames; i += every) at.push(i)
  if (at[at.length - 1] !== clip.frames - 1) at.push(clip.frames - 1)
  const inkAt = new Set([at[Math.floor(at.length / 2)], at[at.length - 1]])
  const states = []
  const marks = []
  const seen = new Set()
  let plane = start.measured.planeBox
  let prev = 0
  let lost = 0
  for (const i of at) {
    if (i > 0) await page.evaluate((ms) => window.__lensClock.step(ms), (i - prev) * clip.step)
    prev = i
    const m = i === 0 ? start.measured : await source.measure({ ink: inkAt.has(i) })
    const missing = m.missing.length > 0
    // Frames before a late subject first appears are a wait, not a loss
    if (missing && states.some((s) => s.m)) lost++
    else plane = m.planeBox
    const p = await page.evaluate(probeInPage, { selectors, plane })
    for (const name of p.marks) if (!seen.has(name)) { seen.add(name); marks.push({ name, i }) }
    const before = states[states.length - 1]
    const box = (s) => (s ? [s.x, s.y, s.w, s.h].map((n) => Math.round(n)).join() : '')
    const moved = !!before && (box(before.m?.subject) !== box(missing ? null : m.subject) || selectors.some((s) => box(before.targets[s]) !== box(p.targets[s])))
    states.push({ i, m: missing ? null : m, targets: p.targets, active: i > 0 && (p.mutations > 0 || p.moving > 0 || moved) })
  }
  return summarize({ every, frames: clip.frames, states, marks, lost, selectors })
}

function summarize(t) {
  const { states, selectors } = t
  const bursts = []
  for (const s of states) {
    if (!s.active) continue
    const last = bursts[bursts.length - 1]
    // Movement that pauses for under a third of a second is one event
    if (last && s.i - last.to <= Math.max(t.every * 2, 10)) last.to = s.i
    else bursts.push({ from: Math.max(0, s.i - t.every), to: s.i })
  }
  const changes = {}
  for (const selector of selectors) {
    const c = { appears: null, first: null, last: null, present: false }
    let before
    for (const s of states) {
      const now = s.targets[selector]
      const sig = now && now.shown ? `${Math.round(now.x)},${Math.round(now.y)},${Math.round(now.w)},${Math.round(now.h)},${now.text},${now.state}` : ''
      if (before !== undefined && sig !== before) {
        if (!before && sig && c.appears === null) c.appears = s.i
        c.first ??= s.i
        c.last = s.i
      }
      if (sig) c.present = true
      before = sig
    }
    c.atStart = !!(states[0].targets[selector]?.shown)
    changes[selector] = c
  }
  const withState = states.filter((s) => s.m)
  return {
    ...t,
    bursts,
    settle: bursts.length ? bursts[bursts.length - 1].to : 0,
    changes,
    /** The page as measured at or just before frame i (the first state if none). */
    at: (i) => [...withState].reverse().find((s) => s.i <= i) ?? withState[0],
    /** The nearest state at or after frame i that has this target. */
    target: (selector, i) => states.find((s) => s.i >= i && s.targets[selector])?.targets[selector] ?? [...states].reverse().find((s) => s.targets[selector])?.targets[selector] ?? null,
  }
}

/** True when all that is missing is the focus element: it may simply not have opened yet. */
export const onlyFocusMissing = (m) => m.missing.length > 0 && m.missing.every((x) => x.startsWith('--focus'))
/**
 * A subject that appears during the clip (a menu that opens, a panel that
 * slides in): the page as measured once it is there and settled, so the
 * camera can be framed and focused on where it will be. Null if it never shows.
 */
export const settledMeasure = (timeline) => [...(timeline?.states ?? [])].reverse().find((s) => s.m)?.m ?? null
/** When (frame) a late subject first shows, or null. */
export const appearsAt = (timeline) => timeline?.states.find((s) => s.m)?.i ?? null

/** Cut a timeline to the first `frames` frames (for --seconds fit). */
export function trimTimeline(t, frames) {
  const states = t.states.filter((s) => s.i <= frames - 1)
  return summarize({ every: t.every, frames, states, marks: t.marks.filter((m) => m.i <= frames - 1), lost: states.filter((s, k) => !s.m && states.slice(0, k).some((p) => p.m)).length, selectors: t.selectors })
}

/** A clip length that ends a beat after the scene settles. */
export function fitSeconds(clip, timeline, { hold = 1.4, min = 3, max = 20 } = {}) {
  const settles = timeline.settle / clip.fps
  return Math.round(Math.min(max, Math.max(min, settles + hold)) * 10) / 10
}

/** The timeline in a few lines, in the clip's own seconds. */
export function describeTimeline(clip, t) {
  const s = (i) => `${(i / clip.fps).toFixed(1)}s`
  const lines = []
  if (!t.bursts.length) lines.push(`scene: nothing on the page moves in these ${clip.seconds}s; the camera's move is the whole clip`)
  else {
    lines.push(`scene: the page moves ${t.bursts.map((b) => `${s(b.from)}-${s(b.to)}`).join(', ')} of ${clip.seconds}s and has settled by ${s(t.settle)}`)
    if (t.settle >= clip.frames - 1 - t.every) lines.push('scene: still moving on the last frame: the clip cuts it off. Lengthen --seconds (or --seconds fit), or raise --speed; fine if the cut is deliberate (the next event has a shot of its own)')
    else if (!clip.fit && clip.seconds - t.settle / clip.fps > Math.max(3, clip.seconds * 0.5)) lines.push(`scene: the last ${(clip.seconds - t.settle / clip.fps).toFixed(1)}s show nothing new; --seconds fit ends a beat after it settles`)
    if (t.bursts[0].from / clip.fps > 2.5) lines.push(`scene: nothing happens for the first ${s(t.bursts[0].from)}; start later with --skip ${Math.round(((t.bursts[0].from / clip.fps) * clip.speed - 0.4) * 1000)} (ms of the scene)`)
  }
  if (t.marks.length) lines.push(`marks: ${t.marks.map((m) => `${m.name} ${s(m.i)}`).join(', ')}`)
  for (const [selector, c] of Object.entries(t.changes)) {
    if (!c.present) lines.push(`${selector}: never on the page in this span`)
    else if (c.first === null) lines.push(`${selector}: there from the start; its box, text and markup do not change (motion drawn by CSS alone inside it, a tick or a switch, is not seen here: read the scene: lines for that)`)
    else lines.push(`${selector}: ${c.appears !== null ? `appears ${s(c.appears)}` : `changes from ${s(c.first)}`}, settled by ${s(c.last)}`)
  }
  return lines
}

/**
 * When a rack focus pulls: [from, to] as shares of the clip. --rack-at is
 * where it lands (seconds, or a mark's time); --rack-over how long it takes.
 */
export function rackWindow(clip, timeline) {
  const total = clip.seconds
  let lands = null
  if (clip.rackAt?.seconds !== undefined) lands = clip.rackAt.seconds
  else if (clip.rackAt?.mark) {
    const mark = timeline?.marks.find((m) => m.name === clip.rackAt.mark)
    if (!mark) throw new Error(`--rack-at ${clip.rackAt.mark}: the scene does not reach that mark in these ${total}s${timeline?.marks.length ? ` (it passes: ${timeline.marks.map((m) => m.name).join(', ')})` : ' (it sets no marks at all); pass seconds instead'}`)
    lands = mark.i / clip.fps
  }
  if (lands === null) {
    const over = Math.min(total, clip.rackOver ?? 0.56 * total)
    return [(total - over) / 2 / total, (total + over) / 2 / total]
  }
  if (lands > total) throw new Error(`--rack-at ${lands}s is past the end of a ${total}s clip`)
  const over = Math.min(lands, clip.rackOver ?? Math.max(0.8, 0.3 * total))
  if (over < 0.3) throw new Error(`--rack-at lands ${lands.toFixed(2)}s into the clip, too soon to pull focus there: start the clip earlier (a smaller --skip or --delay) or pass a later time`)
  return [(lands - over) / total, lands / total]
}

/**
 * The move as a function of the frame. `plan`: { zoom, track:{from,to}|null,
 * rack:{from,to,window:[a,b]}|null }. Returns shotAt(i, measured, focus).
 */
export function mover(opt, clip, plan) {
  const { frames, ease } = clip
  const { zoom, track, rack } = plan
  const drift = { ...clip.drift }
  if (clip.driftZoomShare !== undefined) drift.zoom = zoom * clip.driftZoomShare
  return (i, m, focus) => {
    const p = frames > 1 ? i / (frames - 1) : 0
    const e = frames > 1 ? ease(p) - 0.5 : 0
    const d = (key) => (drift[key] ?? 0) * e
    // A push is a dolly: the camera comes closer on the same lens, so the
    // perspective steepens with it, and at a higher magnification the lens
    // holds less depth (depth of field falls between linearly and with the
    // square of it at these scales; 1.5 here). The band
    // is as deep as asked at the move's tightest frame and deeper while the
    // camera is further off, so focus tightens onto the subject on the way in
    // and opens up on the way out.
    const z = zoom + d('zoom')
    const tightest = zoom + Math.abs(drift.zoom ?? 0) / 2
    const framing = { ...opt, zoom: z, distance: (opt.distance * zoom) / z, band: (opt.band ?? 0.8) * (tightest / z) ** 1.5, at: [opt.at[0] + d('x'), opt.at[1] + d('y')] }
    const lifted = m.subject && m.lift > 0 ? [{ ...m.subject, z: m.lift }] : []
    if (clip.end) {
      // From the first keyframe to the last: the focus point, its place in the frame, the angle, the light and
      // the layers' heights move in a line, zoom, lens distance and f-stop by ratio (a stop is a ratio, and so is a push)
      const t = e + 0.5, end = clip.end, from = focus ?? m.focus
      const line = (a, b) => a + (b - a) * t, ratio = (a, b) => a * (b / a) ** t
      const point = end.focusAt ? { x: line(from.x, end.focusAt[0]), y: line(from.y, end.focusAt[1]) } : from
      // The height of the focus runs from one end's to the other's too: taken from the layer under the point it would
      // step the moment the point crosses a raised element's edge, and the picture would jump with it
      const ends = new Map(end.layers.map((l) => [l.selector, l.z]))
      const up = (l, at1) => (ends.has(l.selector) ? (at1 ? ends.get(l.selector) : line(l.z, ends.get(l.selector))) : l.z)
      const all = [...m.layers, ...lifted]
      const raised = all.map((l) => ({ ...l, z: Math.max(0.01, up(l)) }))
      const heightAt = (x, y, at1) => all.reduce((z, l) => (x >= l.x && y >= l.y && x <= l.x + l.w && y <= l.y + l.h ? Math.max(z, at1 === undefined ? l.z : up(l, at1)) : z), 0)
      const to = end.focusAt ?? [from.x, from.y]
      const focusZ = end.focusAt || end.layers.length ? line(heightAt(from.x, from.y), heightAt(to[0], to[1], true)) : undefined
      const at = end.at ? [line(opt.at[0], end.at[0]), line(opt.at[1], end.at[1])] : opt.at
      const stop = end.fstop && opt.fstop ? { fstop: ratio(opt.fstop, end.fstop) } : {}
      const turn = {}
      for (const k of ['tilt', 'pan', 'spin']) if (end[k] !== null) turn[k] = line(opt[k], end[k])
      const light = {}
      for (const k of ['key', 'vignette']) if (end[k] !== null) light[k] = line(opt.lens[k], end[k])
      return { ...resolveShot({ ...opt, ...stop, ...turn, zoom: end.zoom ? ratio(zoom, end.zoom) : zoom, distance: end.distance ? ratio(opt.distance, end.distance) : opt.distance, at }, { ...m, focus: point, focusZ, subject: null, lift: 0, layers: raised, keep: [] }), light }
    }
    if (rack) {
      // A rack focus: the camera stays where the first frame put it and the
      // plane of focus moves. Re-pivoting the camera on the new point, at the
      // place and size the fixed camera shows it, leaves the picture still
      // (but for a trace of breathing, as a real lens has) and moves the band.
      const [a, b] = rack.window
      const t = ease(Math.min(1, Math.max(0, (p - a) / Math.max(1e-6, b - a))))
      const held = camera(resolveShot(framing, { ...m, focus: rack.from, subject: null, lift: 0, keep: [] }))
      const point = { x: rack.from.x + (rack.to.x - rack.from.x) * t, y: rack.from.y + (rack.to.y - rack.from.y) * t }
      const seen = project(held, point.x, point.y, 0)
      const distance = framing.distance - seen.depth
      return resolveShot({ ...framing, distance, zoom: (framing.zoom * framing.distance) / distance, at: [seen.x / framing.frame[0], seen.y / framing.frame[1]] }, { ...m, focus: point, subject: null, lift: 0, layers: [...m.layers, ...lifted], keep: [] })
    }
    if (!track) return resolveShot(framing, { ...m, focus: focus ?? m.focus })
    // The camera moves; focus is whatever lies under the middle of the frame.
    // No subject: the band of focus stays where it is in the frame, and elements pass through it
    const t = e + 0.5
    return resolveShot(framing, { ...m, focus: { x: track.from.x + (track.to.x - track.from.x) * t, y: track.from.y + (track.to.y - track.from.y) * t }, subject: null, lift: 0, layers: [...m.layers, ...lifted], keep: [] })
  }
}

/** What a rack focus needs of its framing. Returns lines; empty is fine. */
export function judgeRack(opt, zoom, first, rack, label) {
  const lines = []
  const held = camera(resolveShot({ ...opt, zoom }, { ...first, focus: rack.from, subject: null, lift: 0, keep: [] }))
  const seen = project(held, rack.to.x, rack.to.y, 0)
  const [fx, fy] = [seen.x / opt.frame[0], seen.y / opt.frame[1]]
  // The camera does not move, so the far end must already be in the picture
  if (!seen.ok || fx < 0.12 || fx > 0.88 || fy < 0.12 || fy > 0.88) lines.push(`rack: ${label} is outside or at the edge of the frame (at ${fx.toFixed(2)},${fy.toFixed(2)} of it). A rack focus holds the camera, so both ends must be in the picture: lower --zoom, place the start with --at so both fit, or use --travel-to to move the camera instead`)
  // Focus is a matter of depth: two things at one depth are in the same band
  else if (Math.abs(seen.depth) < held.band.depth * 1.6) lines.push(`rack: ${label} lies at nearly the same depth as the start (${Math.round(Math.abs(seen.depth))}px apart; the band of focus is ${Math.round(held.band.depth)}px deep), so both are sharp throughout and nothing would pull. Choose a --look whose depth runs from one to the other (column or aisle for things side by side; rise, fall or low for one above the other), or lower --band`)
  return lines
}

/**
 * Judge a move before it is rendered: its first, middle and last frame,
 * each against the page as the scout found it at that moment.
 */
export function judgeMove(shotAt, opt, clip, { first, timeline, dpr, scale, limits, quick = false }) {
  const lines = []
  const heads = new Set()
  const push = clip.drift?.zoom ?? clip.driftZoomShare ?? 0
  const picks = [[0, 'at the start'], [Math.floor((clip.frames - 1) / 2), 'in the middle'], [clip.frames - 1, 'at the end']]
  for (const [i, when] of clip.frames > 2 ? picks : picks.slice(0, 1)) {
    const seen = clip.lock ? first : timeline?.at(i)?.m ?? first
    // Bare surface is read from the nearest look at the page that mapped it
    const m = seen.ink ? seen : { ...seen, ink: first.ink }
    const opens = appearsAt(timeline)
    const waiting = !!timeline && !timeline.states[0]?.m && opens !== null && i < opens
    for (const line of judge(shotAt(i, m, m.focus), opt.lens, { dpr }, scale, limits)) {
      const head = line.split(':')[0]
      // The beat before a late subject opens is emptier by design
      if (waiting && head === 'bare') continue
      // Further off, the lens holds more depth: a push is judged for deep
      // focus where the camera is closest, not at its wide end
      if (head === 'deep focus' && push && i !== (push > 0 ? clip.frames - 1 : 0)) continue
      if (heads.has(head)) continue
      heads.add(head)
      lines.push(i === 0 ? line : `${when} of the move, ${line}`)
    }
    // A finder only needs to know that it fails
    if (quick && lines.length) return lines
  }
  if (timeline?.lost) lines.push(`focus lost: the focus element is off the page for about ${Math.round((timeline.lost / timeline.states.length) * 100)}% of the clip. Start later (--start-at, --skip), shorten --seconds, or focus something that stays`)
  return lines
}
