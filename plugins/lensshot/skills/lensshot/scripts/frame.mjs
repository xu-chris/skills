// Find a framing before shooting: measures the page once, then tries angles,
// zooms and subject positions against the gate's geometry, with no capture and
// no render, and prints the flags that pass. Seconds, where shooting each
// guess takes a render apiece.
//
//   node scripts/frame.mjs <url | file.html> --focus <selector>
//        [--for ig-story,li-portrait,...] [--size 1600x1200] [--look rise]
//        [--bleed] [--top 2] [--json]
//   node scripts/frame.mjs <url | file.html>            # what can be focused
//
//   --focus   the subject, as for shoot.mjs. Without it, lists the elements
//             on the page worth focusing (marked with data-lens or
//             data-target, open popovers and menus, expanded triggers), each
//             with its size, and the surfaces that could be the --plane
//   --for     one size or several (see --for list); each gets its own answer
//   --look    search this angle only, or several comma-separated (default:
//             the angles that suit the frame's shape: rise, fall, low, desk
//             and side for a landscape frame; column, over and aisle for a
//             tall one, whose band of focus runs down the frame)
//   a move    pass roll.mjs's own flags (--travel-to, --travel, --rack-to,
//             --drift zoom=30%, with --seconds, --speed, --ease, --from-load,
//             --start-at, --skip) and the whole move is checked: the scene is
//             played through unseen, and each framing must pass on the first,
//             middle and last frame against the page as it is at that moment
//   --clip    the same for a camera that holds still while the page moves
//   --top     how many framings to print per size (default 2)
//   --json    the answers as JSON
//
// For a still it measures the page as it loads (after --click, --hover,
// --prepare). For a move it starts where the clip starts and follows the
// scene to the clip's end.
//
// Per size it prints flags to paste after the source and --focus, best first,
// or says that nothing passes and what the closest try still fails. A
// framing that passes here passes --gate; whether it is a good picture is
// still for your eyes (references/verify.md).
//
// Everything below is shared with shoot.mjs.

import { launch } from './browser.mjs'
import { SIZES, helpFrom, parse, resolveShot, shotOptions, sizeList, sourceOptions } from './args.mjs'
import { openPage } from './source.mjs'
import { CLIP_FLAGS, CLIP_VALUES, onlyFocusMissing, settledMeasure, centerOf, clipOptions, describeTimeline, fitSeconds, judgeMove, judgeRack, mover, openAtStart, rackWindow, scout, setLength, trimTimeline } from './move.mjs'
import { LOOKS, LOOKS_FOR, autoZoom, judge, shapeOf } from './optics.mjs'

const TOOL = 'frame'
const o = parse(process.argv.slice(2), TOOL, ['top', ...CLIP_VALUES], [...CLIP_FLAGS, 'clip'])
if (o.for === 'list') {
  console.log(sizeList())
  process.exit(0)
}
if (o.help || !o._[0]) {
  console.log(helpFrom(import.meta.url))
  process.exit(o.help ? 0 : 2)
}
const src = sourceOptions(o, TOOL, { dpr: 1, focusOptional: true })
if (src.image) {
  console.error(`${TOOL}: an image has nothing to measure; frame.mjs reads a page. Shoot the image with --rect and --gate instead.`)
  process.exit(2)
}
const top = Math.max(1, Number(o.top ?? 2) || 2)
// A camera move to check from its first frame to its last, not one still
const moving = !!(o['travel-to'] || o.travel || o['rack-to'] || o.drift || o.clip)
const clip = moving ? clipOptions(o, TOOL) : null
const wanted = o.focus || o['focus-text'] || o['focus-at'] || o.rect

// What on a page is worth focusing, when nothing was named
function candidatesInPage(planeSelector) {
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05
  }
  const name = (el) => {
    for (const a of ['data-lens', 'data-target', 'data-testid']) if (el.hasAttribute(a)) return `[${a}=${el.getAttribute(a)}]`
    if (el.id) return `#${el.id}`
    const role = el.getAttribute('role')
    if (role) return `[role=${role}]`
    if (el.hasAttribute('aria-expanded')) return `${el.tagName.toLowerCase()}[aria-expanded=${el.getAttribute('aria-expanded')}]`
    return el.tagName.toLowerCase() + [...el.classList].slice(0, 2).map((c) => `.${c}`).join('')
  }
  const size = (el) => {
    const r = el.getBoundingClientRect()
    return `${Math.round(r.width)}x${Math.round(r.height)}`
  }
  const text = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)
  const row = (el, kind) => ({ selector: name(el), size: size(el), kind, text: text(el), visible: visible(el) })
  const seen = new Set()
  const out = []
  const add = (selector, kind) => {
    for (const el of document.querySelectorAll(selector)) {
      if (seen.has(el)) continue
      seen.add(el)
      out.push(row(el, kind))
    }
  }
  add('[data-lens]', 'marked')
  add('[data-target]', 'marked')
  add('[role=dialog],[role=menu],[role=listbox],[role=tooltip],[popover],dialog[open]', 'popover')
  add('[aria-expanded=true]', 'open trigger')
  add('[aria-selected=true],[aria-current]', 'selected')
  // Unmarked but subject-sized: rows, cards, list items
  const nth = (el) => `${name(el)}:nth-of-type(${[...el.parentElement.children].filter((c) => c.tagName === el.tagName).indexOf(el) + 1})`
  let extra = 0
  for (const el of document.querySelectorAll('li,tr,[role=row],[role=listitem],[class*=row],[class*=card],[class*=slot],[class*=item]')) {
    const r = el.getBoundingClientRect()
    if (seen.has(el) || !visible(el) || r.width < 120 || r.height < 24 || r.height > 400 || extra >= 14) continue
    seen.add(el)
    extra++
    out.push({ ...row(el, 'row or card'), selector: el.id || el.hasAttribute('data-lens') ? name(el) : nth(el) })
  }
  const planes = []
  for (const el of document.querySelectorAll(planeSelector || '.ss-stage,main,[role=main],[class*=window],[class*=phone]')) if (visible(el)) planes.push(row(el, 'surface'))
  return { out: out.slice(0, 60), planes: planes.slice(0, 8), viewport: `${innerWidth}x${innerHeight}` }
}

const browser = await launch()
const die = async (message) => {
  console.error(`${TOOL}: ${message}`)
  await browser.close()
  process.exit(2)
}

try {
  const opened = moving && wanted ? await openAtStart(browser, src, o, clip, { watch: true }) : null
  const page = opened ? opened.source : await openPage(browser, src)
  if (!wanted) {
    const found = await page.page.evaluate(candidatesInPage, src.plane)
    await browser.close()
    if (o.json) console.log(JSON.stringify(found, null, 2))
    else {
      console.log(`viewport ${found.viewport}. Focus candidates (--focus '<selector>'):`)
      for (const c of found.out) console.log(`  ${c.selector.padEnd(34)} ${c.size.padEnd(10)} ${c.kind}${c.visible ? '' : ', not visible now'}${c.text ? `  "${c.text}"` : ''}`)
      if (!found.out.length) console.log('  none marked. Use any CSS selector, --focus-text "words on it", or mark the element with data-lens.')
      if (found.planes.length) {
        console.log('Surfaces (--plane, when the UI is one part of the page):')
        for (const c of found.planes) console.log(`  ${c.selector.padEnd(34)} ${c.size}`)
      }
    }
    process.exit(0)
  }

  let measured = opened ? opened.measured : await page.measure({ ink: true })
  const late = !!opened && clip.clockMode === 'virtual' && onlyFocusMissing(measured)
  if (measured.missing.length && !late) await die(`not found on the page: ${measured.missing.join('; ')}. Run without --focus to list what is there.`)
  // For a move: play the scene through, so the last frame is checked against the page as it will be then
  let timeline = null
  let track = null
  let rack = null
  if (moving) {
    if (clip.clockMode === 'virtual') {
      timeline = await scout(opened, clip, { selectors: [...new Set([src.focus, clip.travelTo, clip.rackTo].filter(Boolean))] })
      if (clip.fit) {
        setLength(clip, fitSeconds(clip, timeline))
        timeline = trimTimeline(timeline, clip.frames)
      }
      // A subject that opens during the clip is framed where it will be
      if (late) {
        const settled = settledMeasure(timeline)
        if (!settled) await die(`not found on the page at any point of the clip: ${measured.missing.join('; ')}. Run without --focus to list what is there.`)
        measured = settled
      }
    }
    const whereIs = async (selector, i) => timeline?.target(selector, i) ?? (await centerOf(page.page, selector, measured.planeBox))
    if (clip.travels) {
      const to = clip.travelTo ? await whereIs(clip.travelTo, clip.frames - 1) : { x: measured.focus.x + clip.travelBy[0], y: measured.focus.y + clip.travelBy[1] }
      if (!to) await die(`--travel-to: nothing visible matches ${clip.travelTo} at any point of the clip`)
      track = { from: { ...measured.focus }, to: { x: to.x, y: to.y } }
    }
    if (clip.rackTo) {
      let window
      try { window = rackWindow(clip, timeline) } catch (e) { await die(e.message) }
      const to = await whereIs(clip.rackTo, Math.round(window[1] * (clip.frames - 1)))
      if (!to) await die(`--rack-to: nothing visible matches ${clip.rackTo} at any point of the clip`)
      rack = { from: { ...measured.focus }, to: { x: to.x, y: to.y }, window }
    }
  }
  await browser.close()

  const sizes = o.for ? String(o.for).split(',').map((s) => s.trim()).filter(Boolean) : [null]
  for (const s of sizes) if (s && !SIZES[s]) await die(`unknown --for ${s}; see --for list`)
  const asked = o.look ? String(o.look).split(',') : null
  const looks = asked ?? Object.keys(LOOKS)
  for (const l of looks) if (!LOOKS[l]) await die(`unknown --look ${l}; one of ${Object.keys(LOOKS).join(', ')}`)
  const bands = o.band ? [null] : [null, 1.05, 1.3]
  const answers = []

  for (const size of sizes) {
    const base = { ...o, for: size ?? undefined, zoom: undefined, at: undefined, look: undefined }
    const passes = []
    let closest = null
    // With no --look, the angles that suit this frame's shape, best first
    const suited = LOOKS_FOR[shapeOf(shotOptions(base, TOOL, { size: [1600, 1200], scale: 2 }).frame)]
    const tryLooks = asked ?? suited
    for (const lookName of tryLooks) {
      const opt = shotOptions({ ...base, look: lookName }, TOOL, { size: [1600, 1200], scale: 2 })
      const home = opt.at
      const auto = autoZoom(opt.frame, measured.subject)
      const zooms = o.zoom ? [Number(o.zoom)] : Array.from({ length: 34 }, (_, i) => Math.round((1.2 + i * 0.1) * 10) / 10)
      const ats = o.at ? [opt.at] : []
      if (!o.at) for (let x = 0.25; x <= 0.751; x += 0.05) for (let y = 0.28; y <= 0.621; y += 0.04) ats.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100])
      for (const band of bands) for (const zoom of zooms) for (const at of ats) {
        const framing = { ...opt, zoom, at, band: band ?? opt.band }
        // The capture's size is settled afterwards: a framing is not ruled out for it
        // Stricter than the gate on empty ground: a clip's later frames and an opened
        // state shift things a little, and a pass by one point is not a framing
        const limits = { groundLimit: 0.22, bandLimit: 0.1, bareLimit: 0.44, bareBand: 0.18 }
        let shot
        let lines
        if (!moving) {
          shot = resolveShot(framing, measured)
          lines = judge(shot, opt.lens, { dpr: 64 }, opt.scale, limits)
        } else {
          // The whole move: its first, middle and last frame, and for a rack focus both ends in the picture
          const shotAt = mover(framing, clip, { zoom, track, rack })
          const [a, b] = [shotAt(0, measured, measured.focus), shotAt(clip.frames - 1, clip.lock ? measured : timeline?.at(clip.frames - 1)?.m ?? measured)]
          shot = a.zoom >= b.zoom ? a : b
          lines = rack ? judgeRack(framing, zoom, measured, rack, `--rack-to ${clip.rackTo}`) : []
          if (!lines.length) lines = judgeMove(shotAt, framing, clip, { first: measured, timeline, dpr: 64, scale: opt.scale, limits, quick: true })
        }
        // How far this is from the shot one would have asked for: the automatic
        // zoom, the size's own subject position, the default band and look
        const cost = (Math.abs(zoom - auto) / auto) * 30 + Math.hypot(at[0] - home[0], at[1] - home[1]) * 70 + (band ? 6 : 0) + Math.max(0, tryLooks.indexOf(lookName)) * 3
        const entry = { look: lookName, zoom, at, band, cost, lines, opt, shot }
        if (!lines.length) passes.push(entry)
        else if (!closest || lines.length < closest.lines.length || (lines.length === closest.lines.length && cost < closest.cost)) closest = entry
      }
    }
    passes.sort((a, b) => a.cost - b.cost)
    // One answer per look, so the choices differ in more than a decimal
    const best = []
    for (const p of passes) if (!best.some((b) => b.look === p.look)) best.push(p)
    const flags = (e) => {
      // The capture density this zoom needs to stay sharp at the output size
      let dpr = null
      for (const d of [2, 3, 4, 5, 6, 8]) if (!judge(e.shot, e.opt.lens, { dpr: d }, e.opt.scale).some((l) => l.startsWith('soft source'))) { dpr = d; break }
      return [`--look ${e.look}`, `--zoom ${e.zoom}`, `--at ${e.at.join(',')}`, e.band ? `--band ${e.band}` : '', dpr && dpr > 2 ? `--dpr ${Math.max(dpr, 4)}` : '', size ? `--for ${size}` : ''].filter(Boolean).join(' ')
    }
    const label = size ? `${size} ${SIZES[size].px.join('x')}` : `${shotOptions(base, TOOL, { size: [1600, 1200], scale: 2 }).frame.join('x')}`
    answers.push({ size: size ?? 'default', subject: measured.subject && { w: Math.round(measured.subject.w), h: Math.round(measured.subject.h), overlay: !!measured.overlay }, plane: { w: Math.round(measured.plane.w), h: Math.round(measured.plane.h) }, looks: best.map((b) => b.look), scene: timeline ? describeTimeline(clip, timeline) : undefined, seconds: clip?.seconds, passes: best.slice(0, top).map(flags), closest: best.length ? null : closest && { flags: flags(closest), fails: closest.lines.map((l) => l.split(';')[0]) } })
    if (o.json) continue
    if (best.length) {
      console.log(`${label}:`)
      for (const e of best.slice(0, top)) console.log(`  ${flags(e)}`)
    } else {
      console.log(`${label}: no framing passes.`)
      if (closest) {
        console.log(`  closest: ${flags(closest)}`)
        for (const l of closest.lines) console.log(`    ${l.split(';')[0]}`)
      }
      console.log('  A subject that is small beside its surface, or a surface that is small or the wrong shape for this frame, has no close-up here: focus something larger, choose a wider --plane or a larger --viewport, or pass --bleed if the subject may run off the frame.')
    }
  }
  if (!o.json && timeline) for (const line of describeTimeline(clip, timeline)) console.log(line)
  if (o.json) console.log(JSON.stringify(answers, null, 2))
  process.exit(answers.every((a) => a.passes.length) ? 0 : 1)
} catch (e) {
  await die(e.message)
}
