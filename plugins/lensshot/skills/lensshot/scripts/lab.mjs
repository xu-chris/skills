// The lens lab: an interactive page for finding a shot by hand.
//
// It captures the UI flat, puts it under a simulated camera in one
// self-contained HTML file, and opens it. In the page you turn the camera,
// change focal length and f-stop, click to focus, drag the surface under the
// lens, and see the band of focus drawn on the surface and the camera's place
// in three orthographic views. Under the picture is the command line for
// shoot.mjs that takes the same shot. Set a Start and an End keyframe and it
// becomes a roll.mjs line for the move between them, with a preview.
//
//   node scripts/lab.mjs <url|file.html|image> [more sources ...]
//        [--viewport 1600x1000] [--light] [--wait ms] [--out lens-lab.html] [--no-open]
//
//   With no source it loads the skill's own examples, one dark and one light.
//   What a page draws over itself (a popover, a menu, a dialog) is found and
//   raised above the surface as a layer, with its own blur and shadow; the
//   command line carries it as --layer. An image has no layers.
//   An image (png, jpg, webp) is used as it is; a page is captured at
//   --viewport, in the dark color scheme unless --light.
//   The lens is the one shoot.mjs uses: a thin lens on a 36mm sensor, a px of
//   the UI 0.2mm wide. The page needs WebGL2 (any current browser).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, resolve, extname, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { launch } from './browser.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'))
  process.exit(0)
}
const take = (name) => { const i = argv.indexOf(`--${name}`); return i < 0 ? undefined : argv.splice(i, 2)[1] }
const flag = (name) => { const i = argv.indexOf(`--${name}`); if (i < 0) return false; argv.splice(i, 1); return true }
const [vw, vh] = (take('viewport') ?? '1600x1000').split('x').map(Number)
const wait = Number(take('wait') ?? 600)
const out = resolve(take('out') ?? 'lens-lab.html')
const [light, noOpen] = [flag('light'), flag('no-open')]
const unknown = argv.find((a) => a.startsWith('--'))
if (unknown) { console.error(`lab: unknown option ${unknown}. See --help`); process.exit(2) }
if (!(vw > 0 && vh > 0)) { console.error('lab: --viewport is WIDTHxHEIGHT in CSS px, e.g. 1600x1000'); process.exit(2) }

const example = (name) => resolve(here, '..', 'examples', name, 'index.html')
const given = argv.length ? argv.map((src) => ({ src, light })) : [{ src: example('tideway'), light: false, label: 'Tideway (dark example)' }, { src: example('cadence'), light: true, label: 'Cadence (light example)' }]
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
// Runs in the page: what is drawn over it rather than in its flow (a popover, a menu, a dialog, a toast).
// Each comes back with its box, its corner radius, a selector for --layer and its level: 1 above the page, 2 above another.
function findLayers() {
  const found = []
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect()
    if (s.position !== 'fixed' && s.position !== 'absolute') continue
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.5) continue
    if (r.width < 40 || r.height < 24 || r.width * r.height > 0.6 * innerWidth * innerHeight) continue
    if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue
    const raised = s.boxShadow !== 'none' || el.matches('[role=dialog],[role=menu],[role=listbox],[role=tooltip],[popover],dialog')
    const painted = !/rgba?\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.backgroundImage !== 'none'
    if (!raised || !painted) continue
    const over = found.filter((f) => f.el.contains(el))
    const unique = (sel) => { try { return document.querySelectorAll(sel).length === 1 } catch { return false } }
    const cls = [...el.classList].map((c) => '.' + CSS.escape(c)).find(unique)
    const sel = el.id ? '#' + CSS.escape(el.id) : el.dataset.lens && unique(`[data-lens=${el.dataset.lens}]`) ? `[data-lens=${el.dataset.lens}]` : cls ?? null
    found.push({ el, x: r.x, y: r.y, w: r.width, h: r.height, r: Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.width / 2, r.height / 2), level: 1 + Math.max(0, ...over.map((f) => f.level)), sel })
  }
  const kept = found.sort((a, b) => a.level - b.level).slice(0, 4)
  for (const f of kept) f.el.setAttribute('data-lensshot-raised', '')
  return kept.map(({ el, ...l }) => l)
}
const sources = []
let browser = null
for (const [i, g] of given.entries()) {
  const isUrl = /^https?:\/\//.test(g.src)
  const ext = extname(g.src.split('?')[0]).toLowerCase()
  const label = g.label ?? (isUrl ? new URL(g.src).host + new URL(g.src).pathname : basename(g.src))
  if (!isUrl && MIME[ext]) {
    if (!existsSync(g.src)) { console.error(`lab: no such image: ${g.src}`); process.exit(2) }
    sources.push({ name: `s${i}`, label, url: `data:${MIME[ext]};base64,${readFileSync(g.src).toString('base64')}` })
    continue
  }
  const file = g.src.split('?')[0]
  if (!isUrl && !existsSync(file)) { console.error(`lab: no such file: ${file}`); process.exit(2) }
  browser ??= await launch()
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, colorScheme: g.light ? 'light' : 'dark' })
  const url = isUrl ? g.src : pathToFileURL(resolve(file)).href + (g.src.includes('?') ? g.src.slice(g.src.indexOf('?')) : '')
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 })
  } catch (e) {
    console.error(`lab: could not open ${g.src}: ${e.message.split('\n')[0]}`)
    await browser.close()
    process.exit(1)
  }
  await page.waitForTimeout(wait)
  const shot = await page.screenshot({ type: 'jpeg', quality: 88 })
  const layers = await page.evaluate(findLayers)
  // Background first: the surface on its own, without what floats above it, so nothing has to be made up beneath a raised layer
  let under = null
  if (layers.length) {
    await page.addStyleTag({ content: '[data-lensshot-raised]{visibility:hidden!important;transition:none!important}' })
    under = `data:image/jpeg;base64,${(await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')}`
  }
  sources.push({ name: `s${i}`, label, w: vw, layers, under, url: `data:image/jpeg;base64,${shot.toString('base64')}` })
  await page.close()
}
if (browser) await browser.close()

const template = readFileSync(resolve(here, '..', 'assets', 'lab.html'), 'utf8')
writeFileSync(out, template.replace('/*SOURCES*/[]/*END*/', JSON.stringify(sources)))
console.log(`lab -> ${out} (${sources.length} surface${sources.length === 1 ? '' : 's'}: ${sources.map((s) => `${s.label}${s.layers?.length ? `, ${s.layers.length} raised layer${s.layers.length === 1 ? '' : 's'} (${s.layers.map((l) => l.sel ?? 'unnamed').join(', ')})` : ''}`).join('; ')})`)
console.log('In the page: turn the camera, set the f-stop, click to focus. The Copy button holds the flags for shoot.mjs or roll.mjs: run them with the same source.')
if (!noOpen) {
  const cmd = process.platform === 'darwin' ? ['open', [out]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', out]] : ['xdg-open', [out]]
  spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => console.log(`Open it in a browser: ${out}`)).unref()
}
