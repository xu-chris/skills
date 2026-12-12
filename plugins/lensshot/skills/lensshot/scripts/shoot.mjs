// Shoot a still: an angled, hi-res product shot of a UI through a wide-open
// lens. One element is in focus; the rest falls off into blur and vignette.
//
//   node scripts/shoot.mjs <url | file.html | capture.png> --focus <selector>
//        [--out shots/shot.png] [--size 1600x1200] [--scale 2]
//        [--look rise] [--sheet] [--gate] [--json] [--help]
//
//   --out     the image; .png, .jpg or .webp by extension. The absolute path
//             written is printed
//   --size    the frame in CSS px (default 1600x1200)
//   --scale   output pixels per frame px (default 2, so 3200x2400)
//   --sheet   instead of one shot, every --look side by side at a small size,
//             labeled: choose the angle from it, then shoot that one
//   --gate    end `shot passed` only when no line below was printed, else
//             exit 1. The lines come from the shot's geometry:
//               horizon:      the frame looks past the plane's vanishing line
//               ground:       too much empty ground past the UI's edge
//               subject:      the focus element is cut, outside, or too small
//               soft subject: the focus element's corners blur more than a soft edge
//               soft source:  the capture is too small for this zoom and scale
//               bare:         too much of the frame is bare surface: nothing on it
//               flat:         no blur anywhere worth the name
//               deep focus:   most of the UI is sharp; no wide aperture
//   --json    print the resolved shot (camera, layers, lens) as JSON
//
// Everything below is shared with roll.mjs.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { launch } from './browser.mjs'
import { fanOut, fitLensToPage, helpFrom, parse, resolveShot, shotOptions, sizeList, sourceOptions } from './args.mjs'
import { openLens } from './lens.mjs'
import { openImage, openPage } from './source.mjs'
import { LOOKS, camera, describeLens, judge } from './optics.mjs'

const TOOL = 'shoot'
const o = parse(process.argv.slice(2), TOOL, [], ['sheet'])
if (o.for === 'list') {
  console.log(sizeList())
  process.exit(0)
}
if (o.help || !o._[0]) {
  console.log(helpFrom(import.meta.url))
  process.exit(o.help ? 0 : 2)
}
await fanOut(o, TOOL, import.meta.url, process.argv.slice(2), 'shots/shot.png')
const src = sourceOptions(o, TOOL, { dpr: 4 })
const opt = shotOptions(o, TOOL, { size: [1600, 1200], scale: 2 })
const out = resolve(process.cwd(), o.out ?? (o.sheet ? 'shots/looks.png' : 'shots/shot.png'))
const type = /\.jpe?g$/i.test(out) ? 'image/jpeg' : /\.webp$/i.test(out) ? 'image/webp' : 'image/png'

const browser = await launch()
const notes = []
const die = async (message) => {
  console.error(`${TOOL}: ${message}`)
  await browser.close()
  process.exit(2)
}

try {
  // A sheet draws each look small; a shot draws one at full size
  const sheetScale = 0.5
  const canvas = o.sheet ? opt.frame.map((n) => Math.round(n * sheetScale)) : opt.frame.map((n) => Math.round(n * opt.scale))
  const lens = await openLens(browser, canvas[0], canvas[1])

  let measured
  let capture
  if (src.image) {
    const image = openImage(src)
    const size = await lens.setImage(image.buffer, image.mime)
    measured = openImage(src, size).measured()
    capture = { dpr: src.dpr }
  } else {
    const page = await openPage(browser, src, { onNote: (n) => notes.push(n) })
    const m = await page.measure({ ink: true })
    if (m.missing.length) await die(`not found on the page: ${m.missing.join('; ')}. Check the selector, or open the state it lives in with --click or --prepare.`)
    measured = m
    const fitted = fitLensToPage(o, opt, m)
    if (fitted) notes.push(fitted)
    const shotBuffer = await page.capture(m.planeBox)
    await lens.setImage(shotBuffer.buffer, shotBuffer.mime)
    capture = { dpr: src.dpr }
    // What floats above the surface is raised off it, which uncovers the surface beneath: capture that too
    if ((m.subject && m.overlay && m.lift > 0) || m.layers.length) {
      const beneath = await page.capture(m.planeBox, { beneath: true })
      await lens.setImage(beneath.buffer, beneath.mime, 1)
      capture.under = true
    }
    await page.close()
  }

  const describe = (shot) => `tilt ${shot.tilt} spin ${shot.spin} pan ${shot.pan} distance ${shot.distance} zoom ${shot.zoom}`
  const uniforms = (shot, scale) => ({ cam: camera(shot), zoom: shot.zoom, dpr: capture.dpr, scale, layers: shot.layers, keep: shot.keep, lens: opt.lens, seed: 1, under: !!capture.under })

  if (o.sheet) {
    const frames = []
    for (const [name, look] of Object.entries(LOOKS)) {
      const shot = resolveShot({ ...opt, ...look }, measured)
      await lens.render(uniforms(shot, sheetScale))
      const lines = judge(shot, opt.lens, capture, opt.scale)
      frames.push({ name, src: `data:image/jpeg;base64,${(await lens.read('image/jpeg', 0.92)).toString('base64')}`, note: lines.length ? lines.map((l) => l.split(':')[0]).join(', ') : 'passes' })
    }
    const [w, h] = canvas
    const cols = 3
    const sheet = await browser.newPage({ viewport: { width: cols * (w + 12) + 12, height: 400 }, deviceScaleFactor: 1 })
    await sheet.setContent(`<body style="margin:0;background:#1b1b1d;font:13px system-ui;color:#fff">
      <div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:12px;padding:12px">
      ${frames.map((f) => `<figure style="margin:0;position:relative"><img src="${f.src}" style="width:${w}px;display:block">
        <figcaption style="position:absolute;left:8px;top:8px;padding:3px 8px;background:#000c;border-radius:4px"><b>--look ${f.name}</b> · ${f.note}</figcaption></figure>`).join('')}
      </div></body>`)
    await sheet.waitForLoadState('load')
    mkdirSync(dirname(out), { recursive: true })
    await sheet.screenshot({ path: out, fullPage: true })
    console.log(`looks (${frames.map((f) => f.name).join(', ')}) -> ${out}`)
    for (const f of frames) console.log(`  ${f.name}: ${f.note}`)
    await browser.close()
    process.exit(0)
  }

  const shot = resolveShot(opt, measured)
  await lens.render(uniforms(shot, opt.scale))
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, await lens.read(type, 0.95))
  await browser.close()

  console.log(`shot -> ${out} (${canvas[0]}x${canvas[1]})`)
  console.log(`look ${o.look || 'rise'}: ${describe(shot)}`)
  console.log(describeLens(camera(shot)))
  if (shot.subject) console.log(`focus: ${measured.subjectLabel ?? 'the given box'}${measured.lift ? `, lifted ${measured.lift}px` : ', in the plane'}`)
  else console.log(`focus: point ${shot.focus.x},${shot.focus.y}`)
  if (measured.kept.length) console.log(`focus area reaches: ${measured.kept.join(', ')}`)
  else if (measured.lift && !measured.keep.length && !src.image) console.log('note: the lifted element has no marked trigger (aria-expanded="true" or aria-controls); if something opened it, bring that into the focus area with --with <selector> so the shot says where it came from')
  for (const note of notes) console.log(`note: ${note}`)
  if (o.json) console.log(JSON.stringify({ shot, lens: opt.lens, capture, renderer: lens.info.renderer }, null, 2))
  const lines = judge(shot, opt.lens, capture, opt.scale)
  for (const line of lines) console.log(line)
  if (o.gate) {
    if (lines.length) {
      console.log(`shot failed: ${lines.length} line(s) above`)
      process.exit(1)
    }
    console.log('shot passed (necessary, not sufficient: open the image and read references/verify.md)')
  }
} catch (e) {
  await die(e.message)
}
