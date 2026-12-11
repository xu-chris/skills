// Direct the shot before shooting it. From the story (what the viewer should
// take away) and where it will be shown, decides the angle, the camera move,
// its easing, the speed, the length and which part of the interaction to
// show, checks that the framing passes at every size asked for, and prints
// the commands. Nothing is rendered.
//
//   node scripts/direct.mjs <url | file.html> --story <kind> --focus <selector>
//        [--then <selector>] [--for li-vertical,ig-portrait,...]
//        [--audience feed|site|docs|deck] [--still] [source flags]
//   node scripts/direct.mjs --stories
//
//   --story     reveal   something opens or appears: a menu, a popover, a result
//               cause    doing one thing changes another (needs --then: the effect)
//               read     a run of things read in order: rows, rules, steps, a toolbar
//               detail   one control or gesture, studied up close
//               result   one number or outcome that matters
//               place    where a feature lives in the product
//   --focus     the subject (for cause: where the action happens)
//   --then      the second element: the effect, or where the read ends
//   --for       sizes (see --for list). Default by audience: feed li-portrait,
//               site hero, docs og, deck hd
//   --audience  feed  a social feed: autoplays muted among other posts, so the
//                     first frame is already the picture and the look is bolder
//               site  a product page hero: calm, loops, nothing abrupt (default)
//               docs  a changelog or guide: the surroundings stay legible
//               deck  a slide or keynote: one slow, deliberate move
//   --clip-source  the address to film, when the page only animates at
//               another one (say 'page.html?play=1'); adds --from-load
//   --still     plan stills only
//
// Source flags (--plane, --click, --dark, --viewport, --start-at ...) pass
// through to the commands. references/direct.md is the same tree in words.

import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SIZES, helpFrom } from './args.mjs'

// `looks`: angles for a landscape frame; `tall`: for a frame taller than wide,
// where the band of focus should run down the frame (column, aisle) or the
// camera look nearly straight down (over). A square frame tries both.
const STORIES = {
  reveal: { says: 'something opens or appears (not yet open at the start)', looks: ['rise', 'fall', 'desk'], tall: ['column', 'over', 'aisle'], move: 'push', ease: 'settle', speed: 0.5, seconds: 6,
    show: 'Start a beat before it opens (the trigger at rest), let it open, hold on the open state for the last third. The still is the open state with its trigger in the band of focus.' },
  cause: { says: 'doing one thing changes another', looks: ['fall', 'rise', 'side'], tall: ['column', 'aisle', 'over'], move: 'rack', ease: 'rack', speed: 0.5, seconds: 8,
    show: 'Show the action in focus, then pull focus to the effect so it lands as the effect changes; end holding on the changed value. The still is the effect, with the cause in the band of focus (--with).' },
  read: { says: 'a run of things read in order, or filling in one by one', looks: ['fall', 'rise', 'desk'], tall: ['over', 'column', 'aisle'], move: 'along', ease: 'gentle', speed: 1, seconds: 7,
    show: 'The UI can stay still: the camera does the reading, from the first item to the last. If items arrive or tick on, the travel follows them. The still is the one item that matters, bleeding off the frame.' },
  detail: { says: 'one control or gesture, studied', looks: ['low', 'rise', 'side'], tall: ['column', 'aisle', 'over'], move: 'static', ease: 'gentle', speed: 0.4, seconds: 6,
    show: 'One gesture only: the press, the toggle, the drag. Start just before it and end just after it settles. The still is mid-state only if the mid-state is the point; otherwise the settled result.' },
  result: { says: 'one number or outcome', looks: ['desk', 'rise', 'fall'], tall: ['over', 'column', 'aisle'], move: 'push', ease: 'settle', speed: 0.5, seconds: 6,
    show: 'Let the value change or count up while the camera arrives; the end holds the final value. The still is the final value, never a frame mid-count.' },
  place: { says: 'where a feature lives', looks: ['desk', 'side', 'rise'], tall: ['over', 'column', 'desk'], move: 'pull', ease: 'gentle', speed: 1, seconds: 7,
    show: 'Begin close on the feature, pull out until its panel and navigation say where it is. No interaction needed. The still is the wider end.' },
}
const AUDIENCES = {
  feed: { sizes: ['li-portrait'], lens: '--aperture 11 --vignette 0.45', note: 'Feed: the first frame must already be the picture (no lead-in, no fade), the payoff inside 3 seconds of the clip, 6 to 10 seconds in all: read the time stamps on the contact sheet, and if the payoff comes later, start the clip later (--start-at, --delay) or raise --speed. Darker corners and a faster falloff hold the eye against the posts around it.' },
  site: { sizes: ['hero'], lens: '', note: 'Site hero: it loops beside copy, so nothing abrupt. Add --ease linear only if the clip is cut mid-move to loop.' },
  docs: { sizes: ['docs'], lens: '--aperture 6 --edge 3', note: 'Docs: readers need the surroundings. A gentler lens, and the gentlest angle the frame allows (desk; over in a tall frame).', first: { wide: 'desk', tall: 'over' } },
  deck: { sizes: ['hd'], lens: '', note: 'Deck: one slow, deliberate move a speaker can talk over.', ease: 'reveal', seconds: 9 },
}

const argv = process.argv.slice(2)
const take = (name) => {
  const i = argv.indexOf(`--${name}`)
  if (i < 0) return undefined
  const v = argv[i + 1]
  argv.splice(i, 2)
  return v
}
const flag = (name) => {
  const i = argv.indexOf(`--${name}`)
  if (i < 0) return false
  argv.splice(i, 1)
  return true
}
if (flag('help')) { console.log(helpFrom(import.meta.url)); process.exit(0) }
const bad = (m) => { console.error(`direct: ${m}`); process.exit(2) }
if (flag('stories')) {
  for (const [k, s] of Object.entries(STORIES)) console.log(`  ${k.padEnd(7)} ${s.says}: ${s.move === 'along' ? 'the camera travels along it' : s.move}, ${s.speed}x, about ${s.seconds}s`)
  process.exit(0)
}
const [storyName, then, forList, audienceName, still, clipSource] = [take('story'), take('then'), take('for'), take('audience') ?? 'site', flag('still'), take('clip-source')]
const source = argv.find((a) => !a.startsWith('--'))
const story = STORIES[storyName]
const audience = AUDIENCES[audienceName]
if (!source || !story) bad(`pass a source and --story ${Object.keys(STORIES).join('|')} (--stories lists them, --help the rest)`)
if (!audience) bad(`unknown --audience ${audienceName}; one of ${Object.keys(AUDIENCES).join(', ')}`)
const focusAt = argv.indexOf('--focus')
if (focusAt < 0) bad('name the subject with --focus <selector>; run frame.mjs on the page to list what is there')
if (story.move === 'rack' && !then) bad('--story cause needs --then <selector>: the element that changes')
const sizes = (forList ? forList.split(',') : audience.sizes).map((s) => s.trim())
for (const s of sizes) if (!SIZES[s]) bad(`unknown --for ${s}; see shoot.mjs --for list`)

// The audience's lens is part of what gets checked, unless the flags already set it
for (let i = 0, t = audience.lens.split(' ').filter(Boolean); i < t.length; i += 2) if (!argv.includes(t[i])) argv.push(t[i], t[i + 1])

const here = dirname(fileURLToPath(import.meta.url))
const q = (a) => (/^[\w./:=,@%+-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)
const tool = (name, args) => {
  const r = spawnSync('node', [join(here, name), ...args], { encoding: 'utf8', maxBuffer: 1 << 26 })
  try { return JSON.parse(r.stdout) } catch { return { error: (r.stderr || r.stdout).trim().split('\n').pop() || `${name} gave no answer` } }
}
const shapeOf = ([w, h]) => (w / h >= 2.4 ? 'banner' : w / h >= 1.15 ? 'wide' : w / h > 0.85 ? 'square' : 'tall')
// The angles this story wants in a frame of this shape, the audience's own first
const looksFor = (shape) => {
  const mix = shape === 'tall' ? story.tall : shape === 'square' ? [story.looks[0], story.tall[0], story.looks[1], story.tall[1]] : shape === 'banner' ? ['low', ...story.looks] : story.looks
  const first = audience.first && (shape === 'tall' ? audience.first.tall : audience.first.wide)
  return [...new Set([first, ...mix].filter(Boolean))]
}
const rest = argv.map(q).join(' ')
// The page that is filmed: the same one, or the address at which it animates
const clipArgs = clipSource ? [...argv.map((a) => (a === source ? clipSource : a)), '--from-load'] : argv
const clipRest = clipArgs.map(q).join(' ')

console.log(`Story: ${storyName} (${story.says}). Audience: ${audienceName}.`)
console.log(`Show: ${story.show}`)
console.log(audience.note)

// Watch the scene once, unseen: when it moves, when the payoff comes
let speed = story.speed
let scene = null
const timing = { skip: 0, seconds: audience.seconds ?? (audienceName === 'feed' ? Math.min(story.seconds + 1, 10) : story.seconds), rackAt: null, notes: [] }
if (!still) {
  const look = (extra) => tool('scout.mjs', [...clipArgs, ...(then ? ['--then', then] : []), '--speed', String(speed), '--seconds', String(Math.min(30, Math.round(12 / speed))), ...extra, '--json'])
  scene = look([])
  if (scene.error) { timing.notes.push(`could not watch the scene (${scene.error}); timings are the story's defaults`); scene = null }
}
if (scene) {
  const cap = audienceName === 'feed' ? 10 : 12
  const hold = audienceName === 'feed' ? 1 : 1.4
  if (!scene.moves.length) timing.notes.push('nothing on the page moves: the camera\'s move is the whole clip')
  else {
    // Start a beat before the first thing happens
    const firstMove = scene.moves[0][0]
    const shift = firstMove > 1.5 ? firstMove - 0.5 : 0
    if (shift) timing.skip = scene.suggest.skip
    let length = scene.settles - shift + hold
    if (scene.suggest.cutOff) timing.notes.push(`the scene is still moving ${scene.seconds}s in: it may loop, or run long. The clip is cut at ${cap}s`)
    // Too long for this audience at this speed: play it faster rather than cut the payoff
    let k = 1
    if (length > cap) {
      k = Math.min(length / cap, 1.5 / speed)
      timing.notes.push(`at ${speed}x the scene needs ${length.toFixed(1)}s; played at ${Math.round(speed * k * 100) / 100}x to end by ${cap}s`)
      speed = Math.round(speed * k * 100) / 100
      length = Math.min(cap, length / k)
    }
    timing.seconds = Math.round(Math.max(4, length) * 10) / 10
    const when = (t) => Math.round(((t - shift) / k) * 10) / 10
    timing.settles = when(scene.settles)
    // The payoff: when the effect (or the subject) changes
    const focusSel = argv[argv.indexOf('--focus') + 1]
    const payoff = scene.watched[then ?? focusSel]
    const subject = scene.watched[focusSel]
    if (subject && !subject.atStart) timing.notes.push(subject.appears === null ? 'the subject is not on the page in this span: open its state with --click or --prepare, or start at its mark (--start-at)' : `the subject is not there on the first frame (it appears ${when(subject.appears)}s in): focus its trigger instead and keep the subject as --then, or start once it is open with --skip`)
    const at = payoff && (payoff.changes ?? payoff.appears)
    if (at !== null && at !== undefined) {
      timing.payoff = when(at)
      if (story.move === 'rack' && timing.payoff > 0.6) timing.rackAt = timing.payoff
      if (audienceName === 'feed' && timing.payoff > 3) timing.notes.push(`the payoff comes ${timing.payoff}s in; a feed wants it inside 3s. Start later: --skip ${Math.round(timing.skip + (timing.payoff - 2) * speed * 1000)}`)
    } else if (then) timing.notes.push(`${then} does not change in this span: the move runs on the camera's own time`)
    if (scene.marks.length) timing.notes.push(`marks the scene passes: ${scene.marks.map((m) => `${m.name} ${when(m.at)}s`).join(', ')} (--start-at <mark>, --rack-at <mark>)`)
  }
}

let failed = 0
for (const size of sizes) {
  const [w, h] = SIZES[size].px
  const shape = shapeOf([w, h])
  const looks = looksFor(shape)
  console.log(`\n${size} ${w}x${h}`)
  const found = tool('frame.mjs', [...argv, '--for', size, '--look', looks.join(','), '--top', '3', '--json'])
  if (found.error) bad(found.error)
  const a = found[0]
  const sub = a.subject
  if (!a.passes.length) {
    failed++
    console.log(`  No framing passes with ${looks.join(', ')}. Closest: ${a.closest?.flags ?? 'none'} (${(a.closest?.fails ?? []).join(' | ')})`)
    console.log(shape === 'banner' ? '  A banner wants a subject that is itself wide: a row, a toolbar, a line of code.' : shape === 'tall' ? '  A tall frame wants a subject that is itself a column (a list, a popover, a phone screen), or a narrower layout: try --viewport 420x800.' : '  Focus something larger, widen --plane or --viewport, or try every angle: frame.mjs without --look.')
    continue
  }
  // The story's first look that passes, in the order the story prefers
  const order = looks.filter((l) => a.looks.includes(l))
  const pick = (answer, list) => answer.passes.find((p) => p.includes(`--look ${list[0]} `)) ?? answer.passes[0]
  const flags = pick(a, order)
  if (shape === 'banner' && sub?.overlay) console.log('  warning: a popover in a banner is cramped or cut. A banner wants a subject that is itself wide (a row, a toolbar, a line of code): consider another --focus for this size.')
  console.log(`  angle: ${order[0]}${order.length > 1 ? ` (also passes: ${order.slice(1).join(', ')})` : ''}${shape === 'tall' && ['column', 'aisle'].includes(order[0]) ? '; the band of focus runs down the frame' : ''}`)
  console.log(`  still: node scripts/shoot.mjs ${rest} ${flags} --gate`)
  if (still || shape === 'banner') { if (shape === 'banner' && !still) console.log('  clip: none. A banner is a still.'); continue }

  // The move, fitted to the frame's shape and the subject's
  let move = story.move
  const why = []
  const tall = shape === 'tall'
  if (move === 'along') {
    const wide = sub ? sub.w > sub.h * 2 : !tall
    if (then) move = 'to'
    else if (sub?.overlay) { move = 'static'; why.push('a popover is read whole: hold the camera, but for a slow creep in, while its contents fill in') }
    else if (tall && wide) { move = 'static'; why.push('a wide subject in a tall frame leaves no room to travel across it; hold, creeping in slowly, and let the UI move') }
    else move = wide ? 'truck' : 'boom'
  }
  if (move === 'push' && tall && sub?.overlay) { move = 'static'; why.push('a popover already fills a tall frame; a full push would cut it, a slow creep does not') }
  const moves = {
    // Never a dead-still frame: a held camera still creeps in, slowly, the whole clip long
    static: [['--drift', 'zoom=8%'], '--drift zoom=8%', 'held, with a slow creep in: the UI\'s own motion is the event'],
    push: [['--drift', 'zoom=30%'], '--drift zoom=30%', 'push in, arriving as the scene settles'],
    pull: [['--drift', 'zoom=-25%'], '--drift zoom=-25%', 'pull out, from the detail to where it lives'],
    rack: [['--rack-to', then ?? '', ...(timing.rackAt ? ['--rack-at', String(timing.rackAt)] : [])], `--rack-to ${q(then ?? '')}${timing.rackAt ? ` --rack-at ${timing.rackAt}` : ''}`, `rack focus from the cause to the effect, camera held${timing.rackAt ? `; focus lands ${timing.rackAt}s in, as the effect changes` : ''}`],
    to: [['--travel-to', then ?? ''], `--travel-to ${q(then ?? '')}`, 'travel from the first item to the last'],
    truck: [['--travel', `${Math.round((sub?.w ?? 300) * 0.6)},0`], `--travel ${Math.round((sub?.w ?? 300) * 0.6)},0`, 'truck along it'],
    boom: [['--travel', `0,${Math.round((sub?.h ?? 200) * 0.6)}`], `--travel 0,${Math.round((sub?.h ?? 200) * 0.6)}`, 'boom down it'],
  }
  const ease = ['--ease', move === 'static' ? 'linear' : move === 'rack' ? 'rack' : audience.ease ?? story.ease]
  const time = ['--speed', String(speed), '--seconds', String(timing.seconds), ...(timing.skip ? ['--skip', String(timing.skip)] : [])]
  // Find the framing for the move itself: every frame of it, against the page as it plays
  const frameMove = (name) => tool('frame.mjs', [...clipArgs, ...moves[name][0], ...(name === 'static' ? ['--lock'] : []), ...time, '--for', size, '--look', looks.join(','), '--top', '3', '--json'])
  let moved = frameMove(move)
  if (moved.error) { console.log(`  clip: could not be planned (${moved.error})`); failed++; continue }
  if (!moved[0].passes.length && move !== 'static') {
    why.push(`no framing holds from the first frame to the last for a ${move === 'to' ? 'travel' : move} (${(moved[0].closest?.fails ?? []).slice(0, 2).join(' | ')});  the camera holds, creeping in slowly, instead`)
    move = 'static'
    moved = frameMove('static')
  }
  const m = moved[0]
  if (m.error || !m.passes?.length) {
    failed++
    console.log(`  clip: no framing holds for the whole clip. Closest: ${m.closest?.flags ?? 'none'} (${(m.closest?.fails ?? []).join(' | ')})`)
    continue
  }
  const clipFlags = pick(m, looks.filter((l) => m.looks.includes(l)))
  // Clips capture at 2x unless told; say what this zoom needs, and a stage needs more
  const dpr = Math.max(Number(/--dpr (\d+)/.exec(clipFlags)?.[1] ?? 3), argv.includes('--plane') ? 5 : 3)
  const withDpr = argv.includes('--dpr') ? clipFlags : `${clipFlags.replace(/ --dpr \d+/, '')} --dpr ${dpr}`
  console.log(`  move: ${moves[move][2]}${why.length ? ` (${why.join('; ')})` : ''}; ${speed}x speed, ${timing.seconds}s${scene?.moves.length ? ` (the scene settles ${timing.settles}s in)` : ''}`)
  console.log(`  clip: node scripts/roll.mjs ${clipRest} ${withDpr}${moves[move][1] ? ` ${moves[move][1]}` : ''}${move === 'static' ? ' --lock' : ''}${ease.length ? ` ${ease.join(' ')}` : ''} ${time.join(' ')} --gate`)
}
if (timing.notes.length) console.log(`\nTiming:\n${timing.notes.map((n) => `  ${n}`).join('\n')}`)
console.log(`\nA clip of S seconds at speed V shows S x V seconds of the scene. The clip's framing was checked on its first, middle and last frame against the page as it plays; add --out${clipSource ? '' : ', and for an animation the start (--start-at <mark> or --from-load)'}. The picture is still judged by eye (references/verify.md).`)
process.exit(failed ? 1 : 0)
