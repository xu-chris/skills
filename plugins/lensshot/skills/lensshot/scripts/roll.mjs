// Roll a clip: the same angled, wide-aperture shot as shoot.mjs, of a UI in
// motion, in slow motion. The page's clock is held and stepped one frame at a
// time (clock.mjs), so every frame is the scene at an exact time: nothing
// drops or doubles however long a frame takes to capture and render.
//
//   node scripts/roll.mjs <url | file.html> --focus <selector>
//        [--out shots/clip.mp4] [--seconds 6] [--fps 30] [--speed 0.5]
//        [--size 1920x1200] [--scale 1] [--start-at <mark>] [--delay 0]
//        [--skip <ms>] [--from-load] [--fade-in 0] [--fade-out 0]
//        [--rack-at <seconds | mark>] [--rack-over <seconds>] [--no-scout]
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
//   --seconds    length of the clip (default 6), or `fit`: a beat after the
//                scene settles, between 3 and 20 s (the scene is played
//                through unseen first)
//   --fps        frames per second of the clip (default 30)
//   --crf        .mp4 quality, lower is better and larger (default 14, a
//                master to upload: platforms recompress it; 23 for a clip
//                served as is on a web page, a fifth of the size)
//   --speed      scene time per clip time: 0.5 is half speed, 0.25 a quarter,
//                1 real time (default 0.5). The clip covers seconds x speed of
//                the scene
//   --start-at   wait until an element with data-mark="<mark>" is on the page
//                before the first frame (a Stageshow stage sets it from
//                act.mark('<mark>')); times out after 30s
//   --delay      then let the scene run this many ms more, in real time
//   --skip       once the clock is held, step this many ms of the scene's own
//                time before the first frame. Exact; works with --from-load
//   --no-scout   do not play the scene through first (no scene: lines, the
//                last frame is checked against the first frame's layout)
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
//   --rack-at    when the pull lands: seconds into the clip, or a data-mark
//                the scene passes (default: the middle of the clip)
//   --rack-over  how long the pull takes, in seconds (default about a third
//                of the clip, at least 0.8)
//   --shutter N  motion blur: the shutter angle in degrees, 0..360 (default 0, an
//                instant per frame; 180 is a film camera's). Each frame is the
//                average of --shutter-samples (default 8) instants across the
//                exposure, so a clip takes that many times longer to render
//   --end-focus-at, --end-at, --end-zoom, --end-distance, --end-f-stop
//                the last keyframe of a move whose first is the shot's own
//                framing (--focus-at, --at, --zoom, --distance, --f-stop): the
//                camera travels from one to the other. --end-tilt, --end-pan,
//                --end-spin turn it on the way, --end-key and --end-vignette
//                change the light, --end-layer "<sel>@N" the height a --layer
//                of the same selector ends at. Give only what changes. The lens lab (lab.mjs) writes both ends:
//                set Start and End there and copy the line. --end-f-stop
//                needs --f-stop for the start. Not with --travel, --rack-to
//                or --drift
//   --ease       how the move speeds up and slows down, as a cubic Bezier:
//                gentle (0.42,0,0.58,1; the default), settle (0.25,0.1,0.25,1:
//                a long tail onto the last frame), reveal (0.85,0,0.15,1:
//                near-still ends, a sweep between), linear (constant, for
//                loops and cuts mid-move), rack (0.35,0,0.65,1; the default
//                for --rack-to), or four handles. No overshoot: y stays in 0..1
//   --drift      ease the framing over the clip: zoom (a slow push in or out),
//                x, y (the --at position, 0..1), as a total change centered on
//                the still's values: --zoom 2 --drift zoom=0.4 runs from 1.8
//                to 2.2 (added, not multiplied), so --zoom and --at are the
//                middle of the move, not its start. zoom=30% is a share of
//                --zoom. A zoom drift is a dolly, not a lens zoom: the camera
//                moves closer, so perspective steepens and the band of focus
//                thins as it arrives (depth of field falls faster than the
//                magnification rises); pulling out, it deepens. There is no rotation key: a camera that
//                turns around a UI reads as a 3D demo, one that moves over it
//                reads as a film
//   --fade-in    seconds over which the shot comes up from black (default 0).
//                For a shot cut into a sequence: 0.4 after each hard cut
//   --fade-out   seconds over which it goes to black at the end (default 0)
//   --lock       keep the focus and the framing where they were on the first
//                frame: a truly static camera. Without it the camera follows
//                the focus element, so focusing something that is dragged or
//                animated slides the whole UI in the frame; focus a still
//                neighbour with --lock instead. Default: the
//                focus follows the element as it moves or resizes
//   --size, --scale  the frame in CSS px and a factor on the output: --size
//                1600x900 --scale 0.6 frames like 1600x900 and writes 960x540
//                (a quick proof); --for <size> sets both for a platform
//   --poster     also write one frame as a still (the last frame; --poster-at
//                <seconds> picks another)
//   --clock      virtual (default): hold and step the page's clock. real: let
//                the page run slowed down (--slow N, default 6) and sample it
//                on the wall clock, for pages the virtual clock can't drive
//                (video, canvas games on their own timers, server-pushed
//                motion). Less exact: a frame may land a few ms off
//   --dry        check this exact framing and move without rendering: the
//                scene: lines and every gate line it would fail on, in seconds.
//                frame.mjs searches for a framing; this checks the one you chose
//   --gate       as shoot.mjs, judged before rendering on the first, middle
//                and last frame of the move, and again on the rendered first
//                and last frame
//
// Everything below is shared with shoot.mjs. For a clip, --dpr defaults to 2.

import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { launch } from './browser.mjs'
import { fitLensToPage, fanOut, helpFrom, parse, shotOptions, sizeList, sourceOptions } from './args.mjs'
import { openLens } from './lens.mjs'
import { CLIP_FLAGS, CLIP_VALUES, appearsAt, onlyFocusMissing, settledMeasure, centerOf, clipOptions, describeTimeline, fitSeconds, judgeMove, judgeRack, mover, openAtStart, rackWindow, scout, setLength, trimTimeline } from './move.mjs'
import { autoZoom, camera, judge } from './optics.mjs'

const TOOL = 'roll'
const o = parse(process.argv.slice(2), TOOL, [...CLIP_VALUES, 'poster', 'poster-at', 'crf'], [...CLIP_FLAGS, 'dry'])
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
const clip = clipOptions(o, TOOL)

const out = resolve(process.cwd(), o.out ?? 'shots/clip.mp4')
const ext = extname(out).toLowerCase()
const ENCODERS = {
  '.mp4': ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(number('crf', 14, 0, 40)), '-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
  '.mov': ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le'],
  '.webm': ['-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0', '-pix_fmt', 'yuv420p'],
}
if (ext && !ENCODERS[ext]) bad(`--out is .mp4, .mov, .webm, or a folder for PNG frames; got ${ext}`)
if (ext && spawnSync('ffmpeg', ['-version']).status !== 0) bad('ffmpeg is not on the PATH. Install it (brew install ffmpeg), or pass a folder as --out to get numbered PNG frames.')

// Video encoders want even dimensions
const canvas = opt.frame.map((n) => Math.round((n * opt.scale) / 2) * 2)

const browser = await launch()
const notes = []
const die = async (message) => {
  console.error(`${TOOL}: ${message}`)
  await browser.close()
  process.exit(2)
}

try {
  const lens = await openLens(browser, canvas[0], canvas[1])
  const virtual = clip.clockMode === 'virtual'
  const notFound = (m) => `not found on the page: ${m.missing.join('; ')}. Check the selector, or open the state it lives in with --click or --prepare. If it appears later in the scene, start there with --start-at or --skip.${o['from-load'] ? ' With --from-load, a page that needs timers to boot never finishes: drop the flag.' : ''}`

  // Play the scene through once without drawing it: when it moves, which
  // marks it passes, where things are at the end. Seconds, not minutes
  let timeline = null
  if (virtual && !o['no-scout']) {
    const dry = await openAtStart(browser, src, o, clip, { watch: true }).catch((e) => die(e.message))
    if (dry.measured.missing.length && !onlyFocusMissing(dry.measured)) await die(notFound(dry.measured))
    timeline = await scout(dry, clip, { selectors: [...new Set([src.focus, clip.travelTo, clip.rackTo].filter(Boolean))] })
    await dry.source.close()
    if (dry.measured.missing.length && !settledMeasure(timeline)) await die(notFound(dry.measured))
    if (clip.fit) {
      setLength(clip, fitSeconds(clip, timeline))
      timeline = trimTimeline(timeline, clip.frames)
    }
  } else if (clip.fit) await die('--seconds fit plays the scene through first; it does not combine with --no-scout')
  const { frames, step, fps, seconds, speed } = clip
  const posterFrame = o.poster ? Math.min(frames - 1, Math.max(0, o['poster-at'] === undefined ? frames - 1 : Math.round(number('poster-at', 0, 0, seconds) * fps))) : -1

  const start = await openAtStart(browser, src, o, clip, { onNote: (n) => notes.push(n) }).catch((e) => die(e.message))
  const { source, page } = start
  let measured = start.measured
  // The subject opens during the clip: frame and focus where it will be, and let it arrive in focus
  let waiting = false
  if (measured.missing.length) {
    const settled = onlyFocusMissing(measured) && settledMeasure(timeline)
    if (!settled) await die(notFound(measured))
    measured = settled
    waiting = true
    notes.push(`the focus element is not there on the first frame; it appears ${(appearsAt(timeline) / clip.fps).toFixed(1)}s in. The camera is framed and focused on where it will be, so it arrives in focus`)
  }

  // One zoom for the whole clip, from the first frame: a subject that grows should grow
  const zoom = opt.zoom ?? autoZoom(opt.frame, measured.subject)
  const first = measured
  const fitted = fitLensToPage(o, opt, measured)
  if (fitted) notes.push(fitted)
  let focus = { ...measured.focus }
  // Where an element is when the move gets there, not where it was on the first frame
  const whereIs = async (selector, i) => timeline?.target(selector, i) ?? (await centerOf(page, selector, first.planeBox))
  // A tracking shot: where on the UI the middle of the frame is, first and last
  let track = null
  if (clip.travels) {
    let to = clip.travelBy && { x: first.focus.x + clip.travelBy[0], y: first.focus.y + clip.travelBy[1] }
    if (clip.travelTo) {
      to = await whereIs(clip.travelTo, frames - 1)
      if (!to) await die(`--travel-to: nothing visible matches ${clip.travelTo}${timeline ? ' at any point of the clip' : ''}`)
    }
    track = { from: { ...first.focus }, to: { x: to.x, y: to.y } }
  }
  let rack = null
  if (clip.rackTo) {
    let window
    try { window = rackWindow(clip, timeline) } catch (e) { await die(e.message) }
    const to = await whereIs(clip.rackTo, Math.round(window[1] * (frames - 1)))
    if (!to) await die(`--rack-to: nothing visible matches ${clip.rackTo}${timeline ? ' at any point of the clip' : ''}`)
    rack = { from: { ...first.focus }, to: { x: to.x, y: to.y }, window }
  }
  // A camera on a slider: it ramps up and down along the chosen curve
  const shotAt = mover(opt, clip, { zoom, track, rack })
  const scale = canvas[0] / opt.frame[0]
  const scene = timeline ? describeTimeline(clip, timeline) : []
  // An event that starts while the shot is still coming up out of the dark is half lost
  const firstMove = timeline?.bursts[0]?.from
  if (clip.fadeIn && firstMove !== undefined && firstMove / fps < clip.fadeIn + 0.3) scene.push(`scene: the first thing happens ${(firstMove / fps).toFixed(1)}s in, while the shot is still fading up (--fade-in ${clip.fadeIn}); start ${Math.ceil((clip.fadeIn + 0.5 - firstMove / fps) * clip.speed * 10) * 100} ms of the scene earlier (a smaller --skip) so it opens in full light`)

  // Judge the move before drawing it: the start, the middle and the end,
  // each against the page as it will be at that moment
  const rackLines = rack ? judgeRack(opt, zoom, first, rack, `--rack-to ${clip.rackTo}`) : []
  if (o.gate) {
    const early = [...rackLines, ...judgeMove(shotAt, opt, clip, { first, timeline, dpr: src.dpr, scale })]
    if (early.length) {
      for (const line of scene) console.log(line)
      for (const line of early) console.log(line)
      console.log(`clip failed before rendering: ${early.length} line(s) above; nothing was rendered`)
      await browser.close()
      process.exit(1)
    }
  } else if (rackLines.some((l) => l.includes('outside'))) await die(rackLines[0])
  if (o.dry) {
    for (const line of scene) console.log(line)
    for (const line of o.gate ? [] : [...rackLines, ...judgeMove(shotAt, opt, clip, { first, timeline, dpr: src.dpr, scale })]) console.log(line)
    console.log(`look ${opt.lookName}: tilt ${opt.tilt} spin ${opt.spin} pan ${opt.pan} distance ${opt.distance}${opt.zoom ? ` zoom ${opt.zoom}` : ''}`)
    console.log('dry run: the framing was checked on the first, middle and last frame of the move against the page as it plays; nothing was rendered. Lines above, if any, are what the gate would print')
    await browser.close()
    process.exit(0)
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
  let spent = 0   // scene time the last frame's open shutter already stepped through

  for (let i = 0; i < frames; i++) {
    if (i > 0) {
      if (virtual) await page.evaluate((ms) => window.__lensClock.step(ms), step - spent)
      else await page.waitForTimeout(Math.max(0, wallStart + i * step * clip.slow - Date.now()))
    }
    if (!clip.lock || waiting) {
      // The first and last frame are judged, so they are read for bare surface too
      const m = await source.measure({ ink: i === 0 || i === frames - 1 })
      if (m.missing.length) { if (!waiting) lost++ }
      else if (clip.lock) waiting = false
      else {
        waiting = false
        measured = m
        // The focus eases after the element; the element's own box is exact
        const k = i === 0 ? 1 : 1 - Math.exp(-step / 160)
        focus = { x: focus.x + (m.focus.x - focus.x) * k, y: focus.y + (m.focus.y - focus.y) * k }
      }
    }
    const seen = clip.lock ? first : measured
    // Until a late subject opens there is nothing to lift or to throw a shadow
    const at = (j) => shotAt(Math.min(frames - 1, j), waiting ? { ...seen, overlay: false, lift: 0 } : seen, focus)
    const shot = at(i)
    // A cut in a sequence: the shot comes up out of the dark and, if asked, goes back into it
    const up = clip.fadeIn ? Math.min(1, (i + 1) / (clip.fadeIn * fps)) : 1
    const down = clip.fadeOut ? Math.min(1, (frames - i) / (clip.fadeOut * fps)) : 1
    const fade = up * up * (3 - 2 * up) * down * down * (3 - 2 * down)
    // With an open shutter a frame is the average of what the camera and the scene do while it is open
    const open = clip.shutter / 360, samples = open > 0 ? clip.samples : 1
    spent = 0
    for (let k = 0; k < samples; k++) {
      if (k > 0 && virtual) { await page.evaluate((ms) => window.__lensClock.step(ms), (step * open) / samples); spent += (step * open) / samples }
      const now = k ? at(i + (k * open) / samples) : shot
      // A still scene is captured once per frame; only the camera moves across the exposure
      if (k === 0 || virtual) {
        const captured = await source.capture(measured.planeBox)
        await lens.setImage(captured.buffer, captured.mime)
      }
      // Raised elements uncover the surface beneath them: capture it without them
      const raised = !src.image && now.layers.some((l) => l.z > 0.5)
      if (raised && (k === 0 || virtual)) { const beneath = await source.capture(measured.planeBox, { beneath: true }); await lens.setImage(beneath.buffer, beneath.mime, 1) }
      await lens.render({ cam: camera(now), zoom: now.zoom, dpr: src.dpr, scale, layers: now.layers, keep: now.keep, lens: now.light ? { ...opt.lens, ...now.light } : opt.lens, seed: i + 1, fade, under: raised, sample: open > 0 ? k : undefined })
    }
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
    if (i === 0 || i === frames - 1) {
      // A push is judged for deep focus where the camera is closest
      const push = clip.drift?.zoom ?? clip.driftZoomShare ?? 0
      const wideEnd = push && i !== (push > 0 ? frames - 1 : 0)
      for (const line of judge(shot, opt.lens, { dpr: src.dpr }, scale)) if (!(wideEnd && line.startsWith("deep focus"))) if (!(waiting && line.startsWith('bare'))) lines.add(line)
    }
    if (i && i % 30 === 0) process.stderr.write(`roll: frame ${i} of ${frames} (${((Date.now() - began) / i / 1000).toFixed(2)}s each)\n`)
  }

  if (encoder) {
    encoder.stdin.end()
    const code = await new Promise((r) => encoder.on('close', r))
    if (code !== 0) await die(`ffmpeg failed: ${encoderError.trim() || `exit ${code}`}`)
  }

  const sheetPath = `${ext ? out.slice(0, -ext.length) : out}.sheet.jpg`
  // Tall frames go six across, so a sheet of them is still one screen
  const tallFrame = canvas[1] > canvas[0] * 1.2
  const cols = Math.min(tallFrame ? 6 : 3, sheet.length)
  const w = tallFrame ? 420 : 760
  const h = Math.round((w * canvas[1]) / canvas[0])
  const sheetPage = await browser.newPage({ viewport: { width: cols * (w + 8) + 8, height: 300 }, deviceScaleFactor: 1 })
  await sheetPage.setContent(`<body style="margin:0;background:#1b1b1d;font:${tallFrame ? 15 : 13}px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;padding:8px">
    ${sheet.map((f) => `<figure style="margin:0;position:relative"><img src="${f.src}" style="width:${w}px;height:${h}px;display:block"><figcaption style="position:absolute;left:6px;top:6px;padding:2px 6px;background:#000c;border-radius:4px">${f.label}</figcaption></figure>`).join('')}
  </div></body>`)
  await sheetPage.waitForLoadState('load')
  await sheetPage.screenshot({ path: sheetPath, fullPage: true, type: 'jpeg', quality: 88 })
  await browser.close()

  console.log(`clip -> ${out} (${canvas[0]}x${canvas[1]}, ${frames} frames at ${fps}fps, ${seconds}s showing ${((frames * step) / 1000).toFixed(2)}s of the scene at ${speed}x, ${clip.clockMode} clock${clip.fit ? '; length fitted to the scene' : ''})`)
  console.log(`sheet -> ${sheetPath}`)
  if (o.poster) console.log(`poster -> ${resolve(process.cwd(), o.poster)} (frame ${posterFrame + 1})`)
  console.log(`look ${opt.lookName}: tilt ${opt.tilt} spin ${opt.spin} pan ${opt.pan} distance ${opt.distance} zoom ${zoom}${o.drift ? `, drift ${o.drift}` : ''}${clip.travels || rack || o.drift ? `, ease ${clip.easeName}` : ''}`)
  if (rack) console.log(`rack focus: the camera holds; focus pulls ${Math.round(Math.hypot(rack.to.x - rack.from.x, rack.to.y - rack.from.y))}px along the UI to ${clip.rackTo}, from ${(rack.window[0] * seconds).toFixed(1)}s to ${(rack.window[1] * seconds).toFixed(1)}s`)
  if (track) console.log(`travel: the camera moves ${Math.round(Math.hypot(track.to.x - track.from.x, track.to.y - track.from.y))}px along the UI, from ${first.subjectLabel ?? 'the focus'} to ${o['travel-to'] ?? `+${o.travel}`}; focus stays under the middle of the frame`)
  else console.log(`focus: ${first.subjectLabel ?? (first.subject ? 'the given box' : `point ${first.focus.x},${first.focus.y}`)}${first.lift ? `, lifted ${first.lift}px` : ', in the plane'}${o.lock ? ', locked' : ', followed'}`)
  if (first.kept.length) console.log(`focus area reaches: ${first.kept.join(', ')}`)
  if (lost) console.log(`focus lost: the focus element was not on the page for ${lost} of ${frames} frames; the lens held its last position. Start later (--start-at, --delay) or shorten --seconds if that is not the story`)
  for (const line of scene) console.log(line)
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
