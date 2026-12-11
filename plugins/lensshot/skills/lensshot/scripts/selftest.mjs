// Check the lens end to end without eyes: the camera math round-trips, the
// bundled example shoots and passes its gate, and the image it writes is a
// real picture (lit in the middle, sharp at the subject, soft far from it).
//
//   node scripts/selftest.mjs

import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch } from './browser.mjs'
import { LOOKS, camera, project, unproject } from './optics.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let failed = 0
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`)
  if (!ok) failed++
}

// 1. project() and unproject() are inverses, for every look, on the plane and above it
for (const [name, look] of Object.entries(LOOKS)) {
  const shot = { frame: [1600, 1200], at: [0.5, 0.5], zoom: 1.6, ...look, focus: { x: 400, y: 300 }, subject: null, keep: [], layers: [{ x: 0, y: 0, w: 1440, h: 900, z: 0 }] }
  const cam = camera(shot)
  let worst = 0
  for (const [x, y, z] of [[400, 300, 0], [100, 80, 0], [900, 700, 0], [520, 340, 14], [300, 500, 20]]) {
    const s = project(cam, x, y, z)
    const back = unproject(cam, s.x, s.y, z)
    worst = Math.max(worst, Math.hypot(back.x - x, back.y - y), Math.abs(back.depth - s.depth))
  }
  check(`camera round-trip, --look ${name}`, worst < 1e-6, `${worst.toExponential(1)}px`)
}

// 2. The bundled example shoots and passes its gate
const dir = mkdtempSync(join(tmpdir(), 'lensshot-'))
const out = join(dir, 'shot.png')
const run = spawnSync(process.execPath, [join(root, 'scripts/shoot.mjs'), join(root, 'examples/tideway/index.html'), '--focus', '[data-lens=guard]', '--at', '0.46,0.42', '--size', '800x600', '--scale', '1', '--grain', '0', '--out', out, '--gate'], { encoding: 'utf8' })
check('example shoots and passes its gate', run.status === 0, run.status === 0 ? '' : (run.stdout + run.stderr).trim().split('\n').slice(-3).join(' | '))
check('trigger found and brought into the focus area', /focus area reaches: its trigger/.test(run.stdout))

// 3. The picture: brightness and local contrast (a stand-in for sharpness) by region
if (run.status === 0) {
  const browser = await launch()
  const page = await browser.newPage()
  const stats = await page.evaluate(async (b64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const c = new OffscreenCanvas(bitmap.width, bitmap.height)
    const g = c.getContext('2d')
    g.drawImage(bitmap, 0, 0)
    const region = (x, y, w, h) => {
      const d = g.getImageData(x, y, w, h).data
      let sum = 0, edges = 0
      const lum = (i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4
        sum += lum(k)
        if (i) edges += Math.abs(lum(k) - lum(k - 4))
      }
      return { mean: sum / (w * h), edge: edges / (w * h) }
    }
    return { subject: region(300, 200, 200, 120), far: region(520, 440, 200, 120), corner: region(0, 0, 80, 60) }
  }, (await import('node:fs')).readFileSync(out).toString('base64'))
  await browser.close()
  check('the subject is lit', stats.subject.mean > 12, `mean ${stats.subject.mean.toFixed(1)}`)
  check('the subject is sharper than the far UI', stats.subject.edge > stats.far.edge * 1.5, `edge ${stats.subject.edge.toFixed(2)} vs ${stats.far.edge.toFixed(2)}`)
  check('the corner falls off (vignette, ground)', stats.corner.mean < stats.subject.mean, `mean ${stats.corner.mean.toFixed(1)}`)
}
// 4. The framing finder agrees with the gate: what it proposes for a tall frame passes when shot
{
  const found = spawnSync('node', [join(root, 'scripts/frame.mjs'), join(root, 'examples/tideway/index.html'), '--focus', '[data-lens=guard]', '--for', 'ig-story', '--top', '1', '--json'], { encoding: 'utf8' })
  let flags = null
  try { flags = JSON.parse(found.stdout)[0].passes[0] } catch {}
  check('frame.mjs finds a framing for a 9:16 frame', !!flags, flags ?? found.stderr.trim())
  if (flags) {
    const shot = spawnSync('node', [join(root, 'scripts/shoot.mjs'), join(root, 'examples/tideway/index.html'), '--focus', '[data-lens=guard]', ...flags.split(' '), '--gate', '--out', join(dir, 'story.jpg')], { encoding: 'utf8' })
    check('and the shot it proposes passes the gate', shot.status === 0, shot.stdout.split('\n').filter((l) => /^[a-z ]+:/.test(l) && !/^(shot|look|focus)/.test(l)).join(' | '))
  }
}

rmSync(dir, { recursive: true, force: true })
console.log(failed ? `selftest failed: ${failed} check(s)` : 'selftest passed')
process.exit(failed ? 1 : 0)
