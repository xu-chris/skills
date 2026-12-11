// Roll a clip: the same angled, wide-aperture shot as shoot.mjs, of a UI in
// motion, in slow motion. The page's clock is held and stepped one frame at a
// time (clock.mjs), so every frame is the scene at an exact time: nothing
// drops or doubles however long a frame takes to capture and render.
//
//   node scripts/roll.mjs <url | file.html> --focus <selector>
//        [--out shots/clip.mp4] [--seconds 6] [--fps 30] [--speed 0.5]
//        [--size 1920x1200] [--scale 1] [--start-at <mark>] [--delay 0]
//        [--travel-to <selector> | --travel dx,dy | --rack-to <selector>]
//        [--drift zoom=0.06] [--ease gentle|settle|reveal|linear|rack|x1,y1,x2,y2]
//        [--lock] [--poster shots/poster.png]
//        [--clock virtual] [--gate] [--help]
//
//   --out        .mp4 (H.264), .mov (ProRes 422 HQ) or .webm (VP9) by
//                extension, encoded with ffmpeg; or a folder name, for
//                numbered PNG frames and no ffmpeg. A contact sheet of the
//                clip is written beside it (<out>.sheet.jpg): read it, a clip
//                can't be judged from its first frame
//   --seconds    length of the clip
//   --fps        frames per second of the clip (default 30)
//   --speed      scene time per clip time: 0.5 is half speed, 0.25 a quarter,
//                1 real time (default 0.5). The clip covers seconds x speed of
//                the scene
//   --start-at   wait until an element with data-mark="<mark>" is on the page
//                before the first frame (a Stageshow stage sets it from
//                act.mark('<mark>')); times out after 30s
//   --delay      then let the scene run this many ms more, in real time
//   --from-load  hold the clock from the page's first line, so the clip starts
//                at the scene's own time zero (an entrance animation from its
//                first frame). For self-contained pages: one that needs timers
//                to boot won't finish loading, and the focus won't be found
//   --travel-to  move the camera along the UI, from the focus element to this
//                one, at a fixed angle: a tracking shot. The lens stays
//                focused on whatever is under the middle of the frame (the
//                --at position), so focus passes over the UI as the camera
//                does. The camera never rotates
//   --travel     the same, by a distance on the UI instead of to an element:
//                dx,dy in the page's CSS px (e.g. 260,40)
//   --rack-to    pull focus from the focus element to this one while the camera
//                holds still: a rack focus. The frame does not move; the
//                sharp area does, pausing on each end
//   --ease       how the move speeds up and slows down, as a cubic Bezier:
//                gentle (0.42,0,0.58,1; the default), settle (0.25,0.1,0.25,1:
//                a long tail onto the last frame), reveal (0.85,0,0.15,1:
//                near-still ends, a sweep between), linear (constant, for
//                loops and cuts mid-move), rack (0.35,0,0.65,1; the default
//                for --rack-to), or four handles. No overshoot: y stays in 0..1
//   --drift      ease the framing over the clip: zoom (a slow push in or out),
//                x, y (the --at position, 0..1), as a total change centered on
//                the still's values. There is no rotation key: a camera that
//                turns around a UI reads as a 3D demo, one that moves over it
//                reads as a film
//   --lock       keep the focus where it was on the first frame. Default: the
//                focus follows the element as it moves or resizes
//   --poster     also write one frame as a still (the last frame; --poster-at
//                <seconds> picks another)
//   --clock      virtual (default): hold and step the page's clock. real: let
//                the page run slowed down (--slow N, default 6) and sample it
//                on the wall clock, for pages the virtual clock can't drive
//                (video, canvas games on their own timers, server-pushed
//                motion). Less exact: a frame may land a few ms off
//   --gate       as shoot.mjs, judged on the first and last frame
//
// Everything below is shared with shoot.mjs. For a clip, --dpr defaults to 2.

import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { launch } from './browser.mjs'
import { fanOut, helpFrom, parse, resolveShot, shotOptions, sizeList, sourceOptions } from './args.mjs'
import { clockSource } from './clock.mjs'
import { openLens } from './lens.mjs'
import { openPage } from './source.mjs'
import { autoZoom, camera, judge, project } from './optics.mjs'

const TOOL = 'roll'
const o = parse(process.argv.slice(2), TOOL, ['seconds', 'fps', 'speed', 'start-at', 'delay', 'drift', 'travel', 'travel-to', 'rack-to', 'ease', 'poster', 'poster-at', 'clock', 'slow'], ['lock', 'from-load'])
if (o.for === 'list') {
  console.log(sizeList())
  process.exit(0)
}
if (o.help || !o._[0]) {
  console.log(helpFrom(import.meta.url))
  process.exit(o.help ? 0 : 2)
}
const bad = (message) => {
  console.error(`${TOOL}: ${message}`)
  process.exit(2)
}
const number = (name, fallback, min, max) => {
  const n = o[name] === undefined ? fallback : Number(o[name])
  if (!Number.isFinite(n) || n < min || n > max) bad(`invalid --${name}: ${o[name]}`)
  return n
}
await fanOut(o, TOOL, import.meta.url, process.argv.slice(2), 'shots/clip.mp4')
const src = sourceOptions(o, TOOL, { dpr: 2 })
if (src.image) bad('a clip needs a page that moves; shoot.mjs handles an image')
const opt = shotOptions(o, TOOL, { size: [1920, 1200], scale: 1 })
const seconds = number('seconds', 6, 0.1, 120)
const fps = number('fps', 30, 1, 120)
const speed = number('speed', 0.5, 0.01, 4)
const delay = number('delay', 0, 0, 120000)
const slow = number('slow', 6, 1, 60)
const clockMode = o.clock ?? 'virtual'
if (!['virtual', 'real'].includes(clockMode)) bad(`--clock is virtual or real; got ${clockMode}`)
const DRIFT_KEYS = ['zoom', 'x', 'y']
const drift = Object.fromEntries((o.drift ? o.drift.split(',') : []).map((part) => {
  const [key, value] = part.split('=')
  if (['tilt', 'spin', 'pan'].includes(key)) bad(`--drift ${key}: the camera does not rotate during a clip. Move it along the UI with --travel-to or --travel, or push in with --drift zoom=`)
  if (!DRIFT_KEYS.includes(key) || !Number.isFinite(Number(value))) bad(`--drift wants key=value pairs of ${DRIFT_KEYS.join(', ')}; got ${part}`)
  return [key, Number(value)]
}))
if (o.travel && o['travel-to']) bad('pass --travel-to or --travel, not both')
let travelBy = null
if (o.travel) {
  travelBy = o.travel.split(',').map(Number)
  if (travelBy.length !== 2 || travelBy.some((n) => !Number.isFinite(n))) bad(`--travel wants dx,dy in CSS px, e.g. --travel 260,40; got ${o.travel}`)
}
// Easing, as motion-control rigs key it: a cubic Bezier from (0,0) to (1,1)
const EASES = { gentle: [0.42, 0, 0.58, 1], settle: [0.25, 0.1, 0.25, 1], reveal: [0.85, 0, 0.15, 1], linear: [0, 0, 1, 1], rack: [0.35, 0, 0.65, 1] }
const easeName = o.ease ?? (o['rack-to'] ? 'rack' : 'gentle')
const handles = EASES[easeName] ?? easeName.split(',').map(Number)
if (handles.length !== 4 || handles.some((n) => !Number.isFinite(n))) bad(`--ease is one of ${Object.keys(EASES).join(', ')} or four Bezier handles x1,y1,x2,y2; got ${o.ease}`)
if (handles[0] < 0 || handles[0] > 1 || handles[2] < 0 || handles[2] > 1) bad('--ease: x1 and x2 must be within 0..1')
if (handles[1] < 0 || handles[1] > 1 || handles[3] < 0 || handles[3] > 1) bad('--ease: y1 and y2 must be within 0..1. A curve that overshoots rocks the camera past a thin plane of focus')
const bezier = ([x1, y1, x2, y2]) => (x) => {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let [lo, hi] = [0, 1]
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (at(x1, x2, mid) < x) lo = mid; else hi = mid }
  return at(y1, y2, (lo + hi) / 2)
}
const travels = !!(travelBy || o['travel-to'])
if (travels && o['rack-to']) bad('--rack-to holds the camera still; it does not combine with --travel or --travel-to')

const out = resolve(process.cwd(), o.out ?? 'shots/clip.mp4')
const ext = extname(out).toLowerCase()
const ENCODERS = {
  '.mp4': ['-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
  '.mov': ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le'],
  '.webm': ['-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0', '-pix_fmt', 'yuv420p'],
}
if (ext && !ENCODERS[ext]) bad(`--out is .mp4, .mov, .webm, or a folder for PNG frames; got ${ext}`)
if (ext && spawnSync('ffmpeg', ['-version']).status !== 0) bad('ffmpeg is not on the PATH. Install it (brew install ffmpeg), or pass a folder as --out to get numbered PNG frames.')

// Video encoders want even dimensions
const canvas = opt.frame.map((n) => Math.round((n * opt.scale) / 2) * 2)
const frames = Math.max(1, Math.round(seconds * fps))
const step = (1000 / fps) * speed
const posterFrame = o.poster ? Math.min(frames - 1, Math.max(0, o['poster-at'] === undefined ? frames - 1 : Math.round(number('poster-at', 0, 0, seconds) * fps))) : -1

const browser = await launch()
const notes = []
const die = async (message) => {
  console.error(`${TOOL}: ${message}`)
  await browser.close()
  process.exit(2)
}

try {
  const lens = await openLens(browser, canvas[0], canvas[1])
  const initScript = clockMode === 'virtual' ? clockSource(!!o['from-load']) : `window.__stageshow = { ...(window.__stageshow ?? {}), slow: ${slow} }`
  const source = await openPage(browser, src, { initScript, onNote: (n) => notes.push(n) })
  const { page } = source
  if (clockMode === 'real') {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Animation.enable')
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / slow })
  }
  if (o['start-at']) {
    await page.waitForFunction((mark) => !!document.querySelector(`[data-mark="${mark}"]`), o['start-at'], { timeout: 30000 * (clockMode === 'real' ? slow : 1), polling: 16 })
      .catch(() => die(`the page never showed data-mark="${o['start-at']}" in 30s. Does the scene call act.mark('${o['start-at']}'), or set that attribute?`))
  }
  if (delay) await page.waitForTimeout(delay * (clockMode === 'real' ? slow : 1))

  // Held from load: let work queued for "now" (first layout, zero-delay timers) land without moving time
  if (clockMode === 'virtual' && o['from-load']) for (let i = 0; i < 4; i++) await page.evaluate(() => window.__lensClock.step(0))
  let measured = await source.measure()
  if (measured.missing.length) await die(`not found on the page: ${measured.missing.join('; ')}. Check the selector, or open the state it lives in with --click or --prepare. If it appears later in the scene, start there with --start-at or --delay.${o['from-load'] ? ' With --from-load, a page that needs timers to boot never finishes: drop the flag.' : ''}`)
  if (clockMode === 'virtual') await page.evaluate(() => window.__lensClock.freeze())

  // One zoom for the whole clip, from the first frame: a subject that grows should grow
  const zoom = opt.zoom ?? autoZoom(opt.frame, measured.subject)
  const first = measured
  let focus = { ...measured.focus }
  // A tracking shot: where on the UI the middle of the frame is, first and last
  let track = null
  if (travels) {
    let to = travelBy && { x: first.focus.x + travelBy[0], y: first.focus.y + travelBy[1] }
    if (o['travel-to']) {
      to = await page.evaluate(({ selector, plane }) => {
        const el = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length)
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.x + r.width / 2 - plane.x, y: r.y + r.height / 2 - plane.y }
      }, { selector: o['travel-to'], plane: first.planeBox })
      if (!to) await die(`--travel-to: nothing visible matches ${o['travel-to']}`)
    }
    track = { from: { ...first.focus }, to }
  }
  const centerOf = (selector) => page.evaluate(({ selector, plane }) => {
    const el = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2 - plane.x, y: r.y + r.height / 2 - plane.y }
  }, { selector, plane: first.planeBox })
  let rack = null
  if (o['rack-to']) {
    const to = await centerOf(o['rack-to'])
    if (!to) await die(`--rack-to: nothing visible matches ${o['rack-to']}`)
    rack = { from: { ...first.focus }, to }
    // The camera does not move, so the far end must already be in the picture
    const held = camera(resolveShot({ ...opt, zoom }, { ...first, subject: null, lift: 0, keep: [] }))
    const seen = project(held, to.x, to.y, 0)
    const [fx, fy] = [seen.x / opt.frame[0], seen.y / opt.frame[1]]
    if (!seen.ok || fx < 0.15 || fx > 0.85 || fy < 0.15 || fy > 0.85) await die(`--rack-to: ${o['rack-to']} is outside or at the edge of the frame (at ${fx.toFixed(2)},${fy.toFixed(2)} of it). A rack focus holds the camera, so both ends must be in the picture: lower --zoom, move the first subject with --at, or use --travel-to`)
  }
  // A camera on a slider: it ramps up and down along the chosen curve
  const ease = bezier(handles)
  const shotAt = (i, m) => {
    const e = frames > 1 ? ease(i / (frames - 1)) - 0.5 : 0
    const d = (key) => (drift[key] ?? 0) * e
    const framing = { ...opt, zoom: zoom + d('zoom'), at: [opt.at[0] + d('x'), opt.at[1] + d('y')] }
    if (rack) {
      // A rack focus: the camera stays where the first frame put it and the
      // plane of focus moves. Re-pivoting the camera on the new point, at the
      // place and size the fixed camera shows it, leaves the picture still
      // (but for a trace of breathing, as a real lens has) and moves the blur.
      const u = Math.min(1, Math.max(0, (i / Math.max(1, frames - 1) - 0.22) / 0.56))
      const t = ease(u)
      const held = camera(resolveShot(framing, { ...m, focus: rack.from, subject: null, lift: 0, keep: [] }))
      const point = { x: rack.from.x + (rack.to.x - rack.from.x) * t, y: rack.from.y + (rack.to.y - rack.from.y) * t }
      const seen = project(held, point.x, point.y, 0)
      const distance = framing.distance - seen.depth
      const lifted = m.subject && m.lift > 0 ? [{ ...m.subject, z: m.lift }] : []
      return resolveShot({ ...framing, distance, zoom: (framing.zoom * framing.distance) / distance, at: [seen.x / framing.frame[0], seen.y / framing.frame[1]] }, { ...m, focus: point, subject: null, lift: 0, layers: [...m.layers, ...lifted], keep: [] })
    }
    if (!track) return resolveShot(framing, { ...m, focus })
    // The camera moves; focus is whatever lies under the middle of the frame.
    // No subject: the focus area stays a fixed oval there, and elements pass through it
    const t = e + 0.5
    const lifted = m.subject && m.lift > 0 ? [{ ...m.subject, z: m.lift }] : []
    return resolveShot(framing, { ...m, focus: { x: track.from.x + (track.to.x - track.from.x) * t, y: track.from.y + (track.to.y - track.from.y) * t }, subject: null, lift: 0, layers: [...m.layers, ...lifted], keep: [] })
  }

  let encoder = null
  let encoderError = ''
  if (ext) {
    mkdirSync(dirname(out), { recursive: true })
    encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', ...ENCODERS[ext], '-r', String(fps), out], { stdio: ['pipe', 'ignore', 'pipe'] })
    encoder.stderr.on('data', (d) => (encoderError += d))
    encoder.stdin.on('error', () => {})
  } else mkdirSync(out, { recursive: true })

  // A dozen frames across the clip, for the contact sheet
  const sheetAt = new Set(Array.from({ length: Math.min(12, frames) }, (_, k) => Math.round((k * (frames - 1)) / Math.max(1, Math.min(12, frames) - 1))))
  const sheet = []
  const lines = new Set()
  let lost = 0
  const began = Date.now()
  const wallStart = Date.now()

  for (let i = 0; i < frames; i++) {
    if (i > 0) {
      if (clockMode === 'virtual') await page.evaluate((ms) => window.__lensClock.step(ms), step)
      else await page.waitForTimeout(Math.max(0, wallStart + i * step * slow - Date.now()))
    }
    if (!o.lock) {
      const m = await source.measure()
      if (m.missing.length) lost++
      else {
        measured = m
        // The focus eases after the element; the element's own box is exact
        const k = i === 0 ? 1 : 1 - Math.exp(-step / 160)
        focus = { x: focus.x + (m.focus.x - focus.x) * k, y: focus.y + (m.focus.y - focus.y) * k }
      }
    }
    const shot = shotAt(i, o.lock ? first : measured)
    const captured = await source.capture(measured.planeBox)
    await lens.setImage(captured.buffer, captured.mime)
    await lens.render({ cam: camera(shot), zoom: shot.zoom, dpr: src.dpr, scale: canvas[0] / opt.frame[0], layers: shot.layers, keep: shot.keep, lens: opt.lens, seed: i + 1 })
    const png = await lens.read('image/png')
    if (encoder) {
      if (encoder.exitCode !== null) await die(`ffmpeg stopped: ${encoderError.trim() || `exit ${encoder.exitCode}`}`)
      if (!encoder.stdin.write(png)) await new Promise((r) => encoder.stdin.once('drain', r))
    } else writeFileSync(join(out, `frame-${String(i + 1).padStart(5, '0')}.png`), png)
    if (i === posterFrame) {
      const poster = resolve(process.cwd(), o.poster)
      mkdirSync(dirname(poster), { recursive: true })
      writeFileSync(poster, png)
    }
    if (sheetAt.has(i)) sheet.push({ label: `${(i / fps).toFixed(2)}s · scene ${((i * step) / 1000).toFixed(2)}s`, src: `data:image/jpeg;base64,${(await lens.read('image/jpeg', 0.82)).toString('base64')}` })
    if (i === 0 || i === frames - 1) for (const line of judge(shot, opt.lens, { dpr: src.dpr }, canvas[0] / opt.frame[0])) lines.add(line)
    if (i && i % 30 === 0) process.stderr.write(`roll: frame ${i} of ${frames} (${((Date.now() - began) / i / 1000).toFixed(2)}s each)\n`)
  }

  if (encoder) {
    encoder.stdin.end()
    const code = await new Promise((r) => encoder.on('close', r))
    if (code !== 0) await die(`ffmpeg failed: ${encoderError.trim() || `exit ${code}`}`)
  }

  const sheetPath = `${ext ? out.slice(0, -ext.length) : out}.sheet.jpg`
  const cols = Math.min(3, sheet.length)
  const w = 760
  const h = Math.round((w * canvas[1]) / canvas[0])
  const sheetPage = await browser.newPage({ viewport: { width: cols * (w + 8) + 8, height: 300 }, deviceScaleFactor: 1 })
  await sheetPage.setContent(`<body style="margin:0;background:#1b1b1d;font:12px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;padding:8px">
    ${sheet.map((f) => `<figure style="margin:0;position:relative"><img src="${f.src}" style="width:${w}px;height:${h}px;display:block"><figcaption style="position:absolute;left:6px;top:6px;padding:2px 6px;background:#000c;border-radius:4px">${f.label}</figcaption></figure>`).join('')}
  </div></body>`)
  await sheetPage.waitForLoadState('load')
  await sheetPage.screenshot({ path: sheetPath, fullPage: true, type: 'jpeg', quality: 88 })
  await browser.close()

  console.log(`clip -> ${out} (${canvas[0]}x${canvas[1]}, ${frames} frames at ${fps}fps, ${seconds}s showing ${((frames * step) / 1000).toFixed(2)}s of the scene at ${speed}x, ${clockMode} clock)`)
  console.log(`sheet -> ${sheetPath}`)
  if (o.poster) console.log(`poster -> ${resolve(process.cwd(), o.poster)} (frame ${posterFrame + 1})`)
  console.log(`look ${o.look || 'rise'}: tilt ${opt.tilt} spin ${opt.spin} pan ${opt.pan} distance ${opt.distance} zoom ${zoom}${o.drift ? `, drift ${o.drift}` : ''}${travels || rack || o.drift ? `, ease ${easeName}` : ''}`)
  if (rack) console.log(`rack focus: the camera holds; focus pulls ${Math.round(Math.hypot(rack.to.x - rack.from.x, rack.to.y - rack.from.y))}px along the UI to ${o['rack-to']}`)
  if (track) console.log(`travel: the camera moves ${Math.round(Math.hypot(track.to.x - track.from.x, track.to.y - track.from.y))}px along the UI, from ${first.subjectLabel ?? 'the focus'} to ${o['travel-to'] ?? `+${o.travel}`}; focus stays under the middle of the frame`)
  else console.log(`focus: ${first.subjectLabel ?? (first.subject ? 'the given box' : `point ${first.focus.x},${first.focus.y}`)}${first.lift ? `, lifted ${first.lift}px` : ', in the plane'}${o.lock ? ', locked' : ', followed'}`)
  if (first.kept.length) console.log(`focus area reaches: ${first.kept.join(', ')}`)
  if (lost) console.log(`focus lost: the focus element was not on the page for ${lost} of ${frames} frames; the lens held its last position. Start later (--start-at, --delay) or shorten --seconds if that is not the story`)
  for (const note of notes) console.log(`note: ${note}`)
  for (const line of lines) console.log(line)
  if (o.gate) {
    if (lines.size || lost) {
      console.log(`clip failed: ${lines.size + (lost ? 1 : 0)} line(s) above`)
      process.exit(1)
    }
    console.log('clip passed (necessary, not sufficient: read the sheet, then watch the clip)')
  }
} catch (e) {
  await die(e.message)
}
