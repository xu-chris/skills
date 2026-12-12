// The source: open the UI, bring it to the state worth shooting, measure the
// plane and the elements, and take the flat capture the lens works from.
// Nothing here changes the page's DOM (beyond --hide's stylesheet): elements
// are measured where they are, so a live app or a running animation is shot
// as it is.

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DEFAULTS } from './optics.mjs'

/** A URL as given, or a local file path (with any ?query kept) as a file:// URL. */
export function toUrl(source) {
  if (/^(https?|file):/.test(source)) return source
  const [path, query] = source.split(/\?(.*)/s)
  const file = resolve(process.cwd(), path)
  if (!existsSync(file)) throw new Error(`no such file: ${file}`)
  return pathToFileURL(file).href + (query ? `?${query}` : '')
}

// Runs in the page. Finds the plane, the focus element and the layers, and
// reports their boxes relative to the plane's top-left corner.
function measureInPage(q) {
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return false
    const s = getComputedStyle(el)
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.01
  }
  const first = (selector) => {
    let all
    try { all = [...document.querySelectorAll(selector)] } catch { return { error: `not a valid selector: ${selector}` } }
    return { el: all.find(visible) ?? null, count: all.length }
  }
  const byText = (text) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let best = null
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || !n.nodeValue.includes(text) || !visible(el)) continue
      const area = el.getBoundingClientRect().width * el.getBoundingClientRect().height
      if (!best || area < best.area) best = { el, area }
    }
    return best?.el ?? null
  }
  const radius = (el, r) => Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.width / 2, r.height / 2)
  // Something drawn over the page (a popover, a menu, a dialog) rather than in its flow
  const overlay = (el) => {
    for (let n = el, i = 0; n && n !== document.body && i < 4; n = n.parentElement, i++) {
      const s = getComputedStyle(n)
      if (s.position === 'fixed') return true
      if (s.position === 'absolute' && (s.zIndex !== 'auto' || n.matches('[role=dialog],[role=menu],[role=listbox],[role=tooltip],[popover],dialog'))) return true
    }
    return false
  }

  const out = { missing: [], viewport: { w: innerWidth, h: innerHeight } }
  // Elements that float above the surface are marked, so the surface beneath them can be captured on its own
  for (const el of document.querySelectorAll('[data-lensshot-raised]')) el.removeAttribute('data-lensshot-raised')
  // The page's own background, for the ground past its edge
  const solid = (el) => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(getComputedStyle(el).backgroundColor); return m && (m[4] === undefined || Number(m[4]) > 0.9) ? '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('') : null }
  out.background = (q.plane && document.querySelector(q.plane) && solid(document.querySelector(q.plane))) || solid(document.body) || solid(document.documentElement)
  let planeBox = { x: 0, y: 0, width: innerWidth, height: innerHeight }
  let planeRadius = 0
  if (q.plane) {
    const found = first(q.plane)
    if (found.error) return found
    if (!found.el) out.missing.push(`--plane ${q.plane}${found.count ? ' (matched, but nothing visible)' : ''}`)
    else {
      planeBox = found.el.getBoundingClientRect()
      planeRadius = radius(found.el, planeBox)
    }
  }
  out.planeBox = { x: planeBox.x, y: planeBox.y, w: planeBox.width, h: planeBox.height }
  out.plane = { w: planeBox.width, h: planeBox.height, r: planeRadius }
  const box = (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x - planeBox.x, y: r.y - planeBox.y, w: r.width, h: r.height, r: radius(el, r) }
  }

  out.subject = null
  out.overlay = false
  let subjectEl = null
  if (q.focus || q.focusText) {
    const found = q.focus ? first(q.focus) : { el: byText(q.focusText), count: 0 }
    if (found.error) return found
    if (!found.el) out.missing.push(q.focus ? `--focus ${q.focus}${found.count ? ' (matched, but nothing visible)' : ''}` : `--focus-text "${q.focusText}"`)
    else {
      subjectEl = found.el
      if (overlay(found.el)) found.el.setAttribute('data-lensshot-raised', '')
      out.subject = box(found.el)
      out.overlay = overlay(found.el)
      out.subjectLabel = `<${found.el.tagName.toLowerCase()}${found.el.id ? `#${found.el.id}` : ''}> ${Math.round(out.subject.w)}x${Math.round(out.subject.h)}`
    }
  }
  out.layers = []
  for (const layer of q.layers) {
    const found = first(layer.selector)
    if (found.error) return found
    if (!found.el) out.missing.push(`--layer ${layer.selector}`)
    else { out.layers.push({ ...box(found.el), z: layer.z, selector: layer.selector }); found.el.setAttribute('data-lensshot-raised', '') }
  }
  // Context that stays sharp: what was asked for, and a popover's own trigger
  out.keep = []
  out.kept = []
  for (const selector of q.keep) {
    const found = first(selector)
    if (found.error) return found
    if (!found.el) out.missing.push(`--with ${selector}`)
    else out.keep.push(box(found.el))
  }
  if (subjectEl && out.overlay) {
    const id = subjectEl.id || subjectEl.closest('[id]')?.id
    const trigger = (id && [...document.querySelectorAll(`[aria-controls="${CSS.escape(id)}"]`)].find(visible)) || [...document.querySelectorAll('[aria-expanded="true"]')].find((el) => visible(el) && !subjectEl.contains(el))
    if (trigger) {
      out.keep.push(box(trigger))
      out.kept.push(`its trigger <${trigger.tagName.toLowerCase()}> "${(trigger.innerText || trigger.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`)
    }
  }
  // Where the surface carries something to look at: text, pictures, controls.
  // A coarse grid over the plane, one character per cell, so the gate can tell
  // bare surface from UI. Blurred, bare surface is as empty as the ground.
  if (q.ink) {
    const cell = 16
    const [cols, rows] = [Math.max(1, Math.ceil(planeBox.width / cell)), Math.max(1, Math.ceil(planeBox.height / cell))]
    const grid = new Uint8Array(cols * rows)
    const mark = (r) => {
      const [x0, y0, x1, y1] = [r.left - planeBox.x, r.top - planeBox.y, r.right - planeBox.x, r.bottom - planeBox.y]
      if (x1 <= 0 || y1 <= 0 || x0 >= planeBox.width || y0 >= planeBox.height || x1 - x0 < 1 || y1 - y0 < 1) return
      for (let j = Math.max(0, Math.floor(y0 / cell)); j <= Math.min(rows - 1, Math.floor((y1 - 0.01) / cell)); j++) for (let i = Math.max(0, Math.floor(x0 / cell)); i <= Math.min(cols - 1, Math.floor((x1 - 0.01) / cell)); i++) grid[j * cols + i] = 1
    }
    const shown = (el) => (el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : visible(el))
    const root = (q.plane && document.querySelector(q.plane)) || document.body
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim() || !n.parentElement || !shown(n.parentElement)) continue
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) mark(r)
    }
    const area = planeBox.width * planeBox.height
    const paints = (s) => /^rgba?\((?!0, 0, 0, 0\))/.test(s.backgroundColor) && !/, 0(\.0\d*)?\)$/.test(s.backgroundColor)
    for (const el of root.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.width < 4 || r.height < 4 || !shown(el)) continue
      if (el.matches('img,svg,canvas,video,picture,input,textarea,select,[role=img],[role=checkbox],[role=switch],[role=slider],[role=progressbar]')) { mark(r); continue }
      // A small painted thing is a control or a mark: a chip, a dot, an avatar, a toggle
      if (r.width * r.height > area * 0.03 || r.width > 360 || r.height > 120) continue
      const s = getComputedStyle(el)
      if (paints(s) || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0) mark(r)
    }
    out.ink = { cell, cols, rows, lines: Array.from({ length: rows }, (_, j) => Array.from(grid.subarray(j * cols, (j + 1) * cols)).join('')) }
  }
  return out
}

/**
 * Open a page source. Returns { page, dpr, measure(), capture(planeBox), close() }.
 * `initScript`: source to run before the page's own code (the clock, for a clip).
 */
export async function openPage(browser, o, { initScript, onNote = () => {} } = {}) {
  const context = await browser.newContext({
    viewport: o.viewport,
    deviceScaleFactor: o.dpr,
    colorScheme: o.scheme,
    ...(o.storage ? { storageState: resolve(process.cwd(), o.storage) } : {}),
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => onNote(`page exception: ${e.message}`))
  if (initScript) await page.addInitScript({ content: initScript })
  await page.goto(toUrl(o.source), { waitUntil: 'load', timeout: 45000 })
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => onNote('the page never went network-idle; shooting what has loaded'))
  if (o.waitFor) await page.waitForSelector(o.waitFor, { state: 'visible', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  if (o.hide.length) await page.addStyleTag({ content: `${o.hide.join(', ')} { visibility: hidden !important; }` })
  if (o.prepare) {
    const mod = await import(pathToFileURL(resolve(process.cwd(), o.prepare)).href)
    if (typeof mod.default !== 'function') throw new Error(`--prepare ${o.prepare} needs a default export: async (page) => {}`)
    await mod.default(page)
  }
  for (const selector of o.click) await page.locator(selector).first().click({ timeout: 10000 })
  if (o.hover) await page.locator(o.hover).first().hover({ timeout: 10000 })
  await page.waitForTimeout(o.wait)

  // `ink`: also map where the surface carries content (for the gate; costs a walk of the page)
  const measure = async ({ ink = false } = {}) => {
    const m = await page.evaluate(measureInPage, { plane: o.plane, focus: o.focus, focusText: o.focusText, layers: o.layers, keep: o.keep, ink })
    if (m.error) throw new Error(m.error)
    if (o.rect) m.subject = { ...o.rect }
    const point = o.focusAt ? { x: o.focusAt[0], y: o.focusAt[1] } : m.subject ? { x: m.subject.x + m.subject.w / 2, y: m.subject.y + m.subject.h / 2 } : null
    return { ...m, focus: point, lift: o.lift ?? (m.subject && m.overlay ? DEFAULTS.lift : 0) }
  }

  // Bring the subject into the viewport (no --plane), or grow the viewport to hold the plane
  let m = await measure()
  if (!o.plane && m.subject && (m.subject.y < 0 || m.subject.y + m.subject.h > m.viewport.h)) {
    await page.evaluate((y) => window.scrollBy(0, y), m.subject.y + m.subject.h / 2 - m.viewport.h / 2)
    await page.waitForTimeout(150)
  }
  if (o.plane && m.planeBox.y + m.planeBox.h > m.viewport.h) {
    await page.setViewportSize({ width: o.viewport.width, height: Math.ceil(m.planeBox.y + m.planeBox.h + 16) })
    await page.waitForTimeout(150)
  }

  return {
    page,
    dpr: o.dpr,
    measure,
    // `beneath`: the same capture without the raised elements, for the surface they cover
    capture: async (planeBox, { beneath = false } = {}) => {
      const shoot = async () => ({ buffer: await page.screenshot({ type: 'png', clip: { x: planeBox.x, y: planeBox.y, width: planeBox.w, height: planeBox.h }, animations: 'allow', caret: 'initial' }), mime: 'image/png' })
      if (!beneath) return shoot()
      const style = await page.addStyleTag({ content: '[data-lensshot-raised]{visibility:hidden!important;transition:none!important}' })
      try { return await shoot() } finally { await style.evaluate((el) => el.remove()) }
    },
    close: () => context.close(),
  }
}

/** An image source: the capture already exists; the plane is the image at its pixel ratio. */
export function openImage(o, size) {
  const file = resolve(process.cwd(), o.source)
  if (!existsSync(file)) throw new Error(`no such file: ${file}`)
  const buffer = readFileSync(file)
  const mime = /\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : 'image/jpeg'
  return {
    dpr: o.dpr,
    buffer,
    mime,
    measured: () => {
      const plane = { w: size.width / o.dpr, h: size.height / o.dpr, r: 0 }
      const subject = o.rect ? { ...o.rect } : null
      const focus = o.focusAt ? { x: o.focusAt[0], y: o.focusAt[1] } : { x: subject.x + subject.w / 2, y: subject.y + subject.h / 2 }
      return { plane, subject, focus, lift: o.lift ?? 0, layers: [], keep: [], kept: [], missing: [] }
    },
  }
}
