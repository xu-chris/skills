// Watch a scene play before filming it: steps the held clock through a span
// of the page's own time and only measures. Says when the page moves and when
// it has settled, which marks it passes and when, and when each watched
// element appears and changes, in the clip's own seconds. Nothing is drawn,
// so it takes seconds. Use it to time a clip: where to start (--skip), how
// long to run (--seconds), when a rack focus should land (--rack-at).
//
//   node scripts/scout.mjs <url | file.html> [--focus <selector>]
//        [--then <selector>] [--seconds 12] [--speed 0.5]
//        [--from-load | --start-at <mark>] [--skip <ms>] [--json]
//
//   --focus    the subject; reported like any watched element
//   --then     a second element to watch: the effect, the result, the far end
//              of a move (--travel-to and --rack-to are watched too)
//   --seconds  how much clip to look through (default 12; at --speed 0.5
//              that is 6s of the scene)
//   --speed    scene time per clip time, as for roll.mjs (default 0.5)
//   --json     the timeline as JSON, times in clip seconds
//
// It ends with a suggestion: the --skip and --seconds that start a beat
// before the first thing happens and end a beat after the last. roll.mjs
// runs the same look-through before every clip on the virtual clock, and
// `--seconds fit` applies the length by itself.
//
// Everything below is shared with shoot.mjs and roll.mjs.

import { launch } from './browser.mjs'
import { helpFrom, parse, sourceOptions } from './args.mjs'
import { CLIP_FLAGS, CLIP_VALUES, clipOptions, describeTimeline, openAtStart, scout } from './move.mjs'

const TOOL = 'scout'
const o = parse(process.argv.slice(2), TOOL, [...CLIP_VALUES, 'then'], CLIP_FLAGS)
if (o.help || !o._[0]) {
  console.log(helpFrom(import.meta.url))
  process.exit(o.help ? 0 : 2)
}
const src = sourceOptions(o, TOOL, { dpr: 1, focusOptional: true })
if (src.image) {
  console.error(`${TOOL}: an image does not move; scout.mjs reads a page.`)
  process.exit(2)
}
const clip = clipOptions(o, TOOL, { seconds: 12 })
if (clip.clockMode !== 'virtual') {
  console.error(`${TOOL}: the scout steps the held clock; a page that needs --clock real can only be watched by filming it.`)
  process.exit(2)
}

const browser = await launch()
try {
  const start = await openAtStart(browser, src, o, clip, { watch: true })
  const selectors = [...new Set([src.focus, o.then, clip.travelTo, clip.rackTo].filter(Boolean))]
  const t = await scout(start, clip, { selectors })
  await browser.close()
  const sec = (i) => Math.round((i / clip.fps) * 100) / 100
  // Start a beat before the first event, end a beat after the last
  const lead = 0.5
  const firstEvent = t.bursts.length ? sec(t.bursts[0].from) : 0
  const skipClip = Math.max(0, firstEvent - lead)
  const suggest = {
    skip: Math.round((clip.skip + skipClip * clip.speed * 1000) / 10) * 10,
    seconds: t.bursts.length ? Math.round(Math.min(20, Math.max(3, sec(t.settle) - skipClip + 1.4)) * 10) / 10 : null,
    cutOff: t.bursts.length > 0 && t.settle >= clip.frames - 1 - t.every,
  }
  const result = {
    seconds: clip.seconds,
    speed: clip.speed,
    skip: clip.skip,
    moves: t.bursts.map((b) => [sec(b.from), sec(b.to)]),
    settles: t.bursts.length ? sec(t.settle) : null,
    marks: t.marks.map((m) => ({ name: m.name, at: sec(m.i) })),
    watched: Object.fromEntries(Object.entries(t.changes).map(([k, c]) => [k, { present: c.present, atStart: c.atStart, appears: c.appears === null ? null : sec(c.appears), changes: c.first === null ? null : sec(c.first), settled: c.last === null ? null : sec(c.last) }])),
    suggest,
  }
  if (o.json) console.log(JSON.stringify(result, null, 2))
  else {
    for (const line of describeTimeline(clip, t)) console.log(line)
    if (suggest.cutOff) console.log(`suggest: look further; the scene is still moving at ${clip.seconds}s. Raise --seconds here to see where it ends`)
    else if (suggest.seconds) console.log(`suggest: ${suggest.skip ? `--skip ${suggest.skip} ` : ''}--seconds ${suggest.seconds} at --speed ${clip.speed} (starts ${lead}s before the first move, ends 1.4s after the last)`)
  }
} catch (e) {
  console.error(`${TOOL}: ${e.message}`)
  await browser.close()
  process.exit(2)
}
