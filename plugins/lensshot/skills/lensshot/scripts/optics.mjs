// The camera and the lens, as plain math. shoot.mjs and roll.mjs use it to
// place the shot and to judge it; lens.mjs holds the same projection in GLSL.
//
// The model. The UI is a flat plane in CSS px, x right and y down. The focus
// point on it is the origin of the 3D scene. The plane is turned like a CSS
// `rotateX(tilt) rotateY(pan) rotateZ(spin)` about that point (spin first),
// and a lifted element sits `lift` px above the plane along its normal. The
// camera looks down the z axis from `distance` px away, and the focus point
// lands at `at` in the frame, drawn `zoom` times its CSS size:
//
//   screen = at + zoom * distance * P.xy / (distance - P.z)
//
// Depth is P.z: 0 on the focal plane, positive toward the lens. The circle of
// confusion (the blur disc's radius, in output CSS px) is
//
//   w * aperture * zoom * |P.z| / 100    wide aperture: blur grows with depth,
//     * d / (d - P.z)                    by the thin-lens law: faster in front of
//                                        the focal plane than behind it
// + edge * smoothstep(0.9, 3, r)         and toward the far ends of the band
// + under * footprint                    optional: the plane beneath a lifted element
//
// The focus area is a band, as a flat-field macro lens draws it. The focal
// plane is a flat sheet; a tilted surface meets it along a line, and what
// lies within a little depth of that line is sharp, right across the frame.
// Lines of equal depth are parallel on the surface, so in perspective the
// band is a trapezoid: broad where the surface is near, tapering away. r is
// the distance from the band's middle: depth over the band's half-depth,
// joined with the distance along the band over its half-length, and
// w = smoothstep(0.8, 2.6, r). The band is as deep as the subject needs, so
// the subject's far corners soften a little and it sits in its surroundings.

const rad = (deg) => (deg * Math.PI) / 180

/** Named camera angles. Each is a starting point; any flag overrides its part. */
export const LOOKS = {
  // The UI's lines climb to the right, the plane falls away up and left
  rise: { tilt: 52, pan: 0, spin: -26, distance: 2200 },
  // Mirror image: lines fall to the right
  fall: { tilt: 50, pan: 0, spin: 22, distance: 2200 },
  // Grazing, close to the surface: a long run of blur behind the subject
  low: { tilt: 61, pan: 0, spin: -31, distance: 1900 },
  // Gentle: most of the UI stays legible
  desk: { tilt: 36, pan: 6, spin: -12, distance: 2600 },
  // Turned sideways more than tipped back: depth runs left to right
  side: { tilt: 26, pan: -34, spin: 7, distance: 2000 },
  // For a tall frame. The camera is turned on its side, so the surface falls
  // away to the right and the band of focus runs down the frame: a whole
  // column of the UI is sharp from top to bottom
  column: { tilt: 12, pan: -40, spin: 3, distance: 2100 },
  // Its mirror image: the surface falls away to the left
  aisle: { tilt: 12, pan: 38, spin: -3, distance: 2100 },
  // Straight down the UI's vertical, square to its lines: no turn at all, the surface
  // recedes directly away from the lens. A film's opening shot, travelled along
  straight: { tilt: 56, pan: 0, spin: 0, distance: 1500 },
  // Seen from the side more than rotated: the lines of text stay close to level and run
  // across the frame, so they read and the camera can travel along them left to right
  even: { tilt: 32, pan: 34, spin: -18, distance: 1900 },
  // Overhead, as from a copy stand: nearly square to the surface, a deep band
  over: { tilt: 27, pan: 4, spin: -9, distance: 2800 },
}

/** Width over height, as a class: a look that suits a landscape frame leaves a tall one mostly blur. */
export const shapeOf = ([w, h]) => (w / h >= 2.4 ? 'banner' : w / h >= 1.15 ? 'wide' : w / h > 0.85 ? 'square' : 'tall')

/** The angles worth trying in a frame of this shape, best first. */
export const LOOKS_FOR = {
  banner: ['low', 'rise', 'fall', 'desk'],
  wide: ['rise', 'fall', 'low', 'desk', 'side', 'even', 'straight'],
  square: ['rise', 'over', 'column', 'fall', 'desk', 'aisle'],
  tall: ['column', 'over', 'aisle', 'desk', 'side'],
}
export const lookFor = (frame) => LOOKS_FOR[shapeOf(frame)][0]

export const DEFAULTS = {
  at: [0.5, 0.5],
  // No fixed aperture: the f-stop is solved from --band (how much of the subject the depth of field holds)
  aperture: null,
  band: 0.8,
  edge: 0,
  under: 0,
  reach: 240,
  lift: 24,
  maxBlur: 30,
  key: 0,
  vignette: 0.3,
  vignetteStart: 0.38,
  ground: '#08090a',
  grain: 0.022,
  shadow: 0.7,
  spread: 36,
  radius: 0,
  taps: 96,
}

/** Row-major 3x3 for rotateX(tilt) rotateY(pan) rotateZ(spin), y down, z toward the viewer. */
export function rotation(tilt, pan, spin) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rad(tilt)), Math.sin(rad(tilt)), Math.cos(rad(pan)), Math.sin(rad(pan)), Math.cos(rad(spin)), Math.sin(rad(spin))]
  const ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]
  const rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]
  const rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]]
  const mul = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]))
  return mul(rx, mul(ry, rz))
}

/**
 * Everything the shader needs for one frame, from the resolved shot.
 * `shot`: { frame:[w,h], at:[fx,fy], zoom, tilt, pan, spin, distance, focus:{x,y}, layers:[{x,y,w,h,r,z}] }
 * layers[0] is the plane itself; the focus layer is the highest one that contains the focus point.
 */
export function camera(shot) {
  const R = rotation(shot.tilt, shot.pan, shot.spin)
  // The focus sits on the highest layer under the focus point, unless a move carries its height from one keyframe to the next
  const focusZ = shot.focusZ ?? shot.layers.reduce((z, l, i) => (i && inside(l, shot.focus) ? Math.max(z, l.z) : z), 0)
  const [W, H] = shot.frame
  const cam = { R, d: shot.distance, f: shot.zoom * shot.distance, at: [shot.at[0] * W, shot.at[1] * H], focus: [shot.focus.x, shot.focus.y, focusZ] }
  // The band of focus. Depth is linear across the frame's middle, so its
  // gradient there gives the band's direction (along lines of equal depth)
  // and how many frame px one px of depth covers.
  const s = shot.subject
  const k = shot.band ?? DEFAULTS.band
  const [p0, px, py] = [unproject(cam, cam.at[0], cam.at[1], focusZ), unproject(cam, cam.at[0] + 1, cam.at[1], focusZ), unproject(cam, cam.at[0], cam.at[1] + 1, focusZ)]
  const g = p0.ok && px.ok && py.ok ? [px.depth - p0.depth, py.depth - p0.depth] : [0, 0]
  const n = Math.hypot(g[0], g[1])
  // Square to the surface there is no depth: the band lies level and everything is in it
  const dir = n > 1e-4 ? [-g[1] / n, g[0] / n] : [1, 0]
  // Deep enough to hold the subject with its far corners just outside, and
  // the middle of each piece of context (a popover's trigger) inside
  const corners = s ? [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h]].map(([x, y]) => project(cam, x, y, focusZ)) : []
  const depths = corners.map((p) => Math.abs(p.depth))
  const kept = (shot.keep || []).map((c) => project(cam, c.x + c.w / 2, c.y + c.h / 2, 0))
  for (const p of kept) depths.push(Math.abs(p.depth) / 0.8)
  const depth = Math.max(10, (depths.length ? Math.max(...depths) : n > 1e-4 ? (0.06 * Math.min(W, H)) / n : 10) * k)
  // Its middle along its own length: over the subject and its context
  const pts = [...corners, ...kept]
  const mid = pts.length ? [(Math.min(...pts.map((p) => p.x)) + Math.max(...pts.map((p) => p.x))) / 2, (Math.min(...pts.map((p) => p.y)) + Math.max(...pts.map((p) => p.y))) / 2] : cam.at
  // Half the frame's reach in the band's direction, before the ends soften
  const length = 0.42 * (Math.abs(dir[0]) * W + Math.abs(dir[1]) * H) * (k / DEFAULTS.band)
  return { ...cam, band: { cx: mid[0], cy: mid[1], x: dir[0], y: dir[1], depth, length, perPx: n }, lens: thinLens(shot, depth) }
}

const inside = (l, p) => p.x >= l.x && p.x <= l.x + l.w && p.y >= l.y && p.y <= l.y + l.h

/** Plane point (CSS px) at height z -> frame position (CSS px) and depth. */
export function project(cam, x, y, z = 0) {
  const [a, b, k] = [x - cam.focus[0], y - cam.focus[1], z - cam.focus[2]]
  const { R } = cam
  const X = R[0][0] * a + R[0][1] * b + R[0][2] * k
  const Y = R[1][0] * a + R[1][1] * b + R[1][2] * k
  const Z = R[2][0] * a + R[2][1] * b + R[2][2] * k
  const w = cam.d - Z
  return { x: cam.at[0] + (cam.f * X) / w, y: cam.at[1] + (cam.f * Y) / w, depth: Z, ok: w > 1 }
}

/** Frame position (CSS px) -> the point of the plane at height z seen there, and its depth. */
export function unproject(cam, sx, sy, z = 0) {
  const { R, d, f } = cam
  const [qx, qy, k] = [sx - cam.at[0], sy - cam.at[1], z - cam.focus[2]]
  const m00 = R[0][0] + (qx * R[2][0]) / f
  const m01 = R[0][1] + (qx * R[2][1]) / f
  const m10 = R[1][0] + (qy * R[2][0]) / f
  const m11 = R[1][1] + (qy * R[2][1]) / f
  const bx = (qx * (d - k * R[2][2])) / f - k * R[0][2]
  const by = (qy * (d - k * R[2][2])) / f - k * R[1][2]
  const det = m00 * m11 - m01 * m10
  if (Math.abs(det) < 1e-6) return { ok: false }
  const a = (bx * m11 - m01 * by) / det
  const b = (m00 * by - bx * m10) / det
  const Z = R[2][0] * a + R[2][1] * b + R[2][2] * k
  return { x: a + cam.focus[0], y: b + cam.focus[1], depth: Z, ok: d - Z > 1 }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** A CSS px of the UI on a laptop display, mm; the full-frame sensor's width, mm; the acceptable circle of confusion on it, mm. */
export const [PX_MM, SENSOR_MM, COC_MM] = [0.2, 36, 0.03]

/**
 * The lens as a camera has it. The frame is a 36mm sensor and a px of the UI
 * is PX_MM wide, so the framing fixes the magnification m, the camera distance
 * fixes the subject distance s, and the two fix the focal length F = s*m/(1+m).
 * The f-stop N then gives the aperture's diameter F/N, and a point `dz` nearer
 * than the focal plane images to a disc of diameter (F/N) * m * dz / (s - dz):
 * in frame px per 100px of depth at the focal plane, a radius of
 * 50 * m / ((1 + m) * N). Nothing else decides the blur.
 * With no f-stop given it is solved, as a photographer does it: the widest
 * aperture that still holds the subject, its far corners (scaled by --band)
 * softening by SOFT of the frame's width and no more.
 */
const SOFT = 1 / 400
export function thinLens(shot, subjectDepth) {
  const [W] = shot.frame
  const m = (shot.zoom * SENSOR_MM) / (W * PX_MM)
  const s = shot.distance * PX_MM
  const F = (s * m) / (1 + m)
  const per = (N) => (50 * m) / ((1 + m) * N)
  let N = shot.fstop
  if (shot.aperture != null) N = shot.aperture > 0 ? per(shot.aperture) : Infinity
  const solved = N == null
  if (solved) N = Math.min(22, Math.max(1.2, per((SOFT * W * 100) / (subjectDepth * shot.zoom))))
  const aperture = Number.isFinite(N) ? per(N) : 0
  // Total depth of field for the acceptable circle of confusion, in mm and in px of depth
  const dof = Number.isFinite(N) ? (2 * N * COC_MM * (1 + m)) / (m * m) : Infinity
  return { N, solved, m, s, F, aperture, dof, dofPx: dof / PX_MM }
}

/** One line for the log: the lens in a photographer's terms. */
export const describeLens = (cam) => {
  const l = cam.lens
  if (!Number.isFinite(l.N)) return 'lens: depth of field off'
  const strip = cam.band.perPx > 1e-4 ? `, a strip ${Math.round((l.dofPx * cam.band.perPx) / 1)}px deep in the frame` : ''
  return `lens: ${Math.round(l.F)}mm at f/${l.N.toFixed(1)}${l.solved ? ' (solved from --band)' : ''}, subject at ${(l.s / 10).toFixed(0)}cm, magnification 1:${(1 / l.m).toFixed(1)}, depth of field ${l.dof.toFixed(1)}mm${strip}`
}

/**
 * The thin-lens term. A point at object distance Z, with the lens focused at
 * Z0, images to a disc of diameter A * |Z - Z0| / Z * f / (Z0 - f) on the
 * sensor (A the aperture's diameter). Here Z0 is the camera distance d and
 * Z = d - depth, and --aperture is that disc's radius in frame px per 100px of
 * depth right at the focal plane, so the rest of the formula is Z0 / Z:
 * foreground blurs faster than background, and background blur levels off.
 * Because --aperture is set at the focal plane, changing --distance with the
 * framing held (a dolly zoom) leaves the depth of field as it was, as the
 * formula says it should: at one magnification only the aperture decides it.
 */
export const thin = (cam, depth) => cam.d / Math.max(cam.d - depth, cam.d * 0.25)

/** Distance from the middle of the band of focus: under 1 inside it. */
export const bandR = (cam, sx, sy, depth) => Math.hypot(Math.abs(depth) / cam.band.depth, Math.abs((sx - cam.band.cx) * cam.band.x + (sy - cam.band.cy) * cam.band.y) / cam.band.length)

/** Blur radius in output CSS px at a frame position, for the plane at height z (no under-blur). */
export function coc(cam, shot, lens, sx, sy, z = 0) {
  const hit = unproject(cam, sx, sy, z)
  if (!hit.ok) return null
  const r = bandR(cam, sx, sy, hit.depth)
  return Math.min(lens.maxBlur, (cam.lens.aperture * shot.zoom * Math.abs(hit.depth) * thin(cam, hit.depth)) / 100 + lens.edge * smooth(0.9, 3, r))
}

/** A zoom that gives the focus element about half of the frame's width, and never a UI drawn small. */
export function autoZoom(frame, rect) {
  if (!rect) return 1.5
  const [W, H] = frame
  const tall = H / W
  // The subject takes about half the width of a landscape frame. A tall frame
  // wants it wider, or the tilted UI stops short of the frame's foot; a wide
  // frame is limited by its height instead
  const want = Math.min(0.48 * W * (tall < 0.95 ? 1 : Math.min(1.75, 1.3 * tall)), 0.78 * H)
  const [low, high] = [1.3, tall < 0.95 ? 2.6 : 3.4]
  return Math.round(Math.min(high, Math.max(low, want / Math.max(rect.w, rect.h * 1.25))) * 100) / 100
}

/**
 * Judge the shot from its geometry alone. Returns lines; an empty list is a
 * pass. Every line names something a viewer sees, and the flag that fixes it.
 * `source`: { dpr } texels per plane px; `scale`: output px per frame CSS px.
 */
const nearInk = new WeakMap()
/** Is there text, a picture or a control within about 50px of this point of the plane? */
function hasInk(ink, x, y) {
  let near = nearInk.get(ink)
  if (!near) {
    // Spread each inked cell three cells every way, once
    const { cols, rows, lines } = ink
    near = new Uint8Array(cols * rows)
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (lines[j][i] !== '1') continue
      for (let b = Math.max(0, j - 3); b <= Math.min(rows - 1, j + 3); b++) for (let a = Math.max(0, i - 3); a <= Math.min(cols - 1, i + 3); a++) near[b * cols + a] = 1
    }
    nearInk.set(ink, near)
  }
  const [i, j] = [Math.floor(x / ink.cell), Math.floor(y / ink.cell)]
  return i >= 0 && j >= 0 && i < ink.cols && j < ink.rows && near[j * ink.cols + i] === 1
}

export function judge(shot, lens, source, scale, { groundLimit = 0.3, bandLimit = 0.16, bareLimit = 0.5, bareBand = 0.24 } = {}) {
  // A subject isolated in the dark on purpose: emptiness is the composition, not a mistake
  if (lens.isolated) [groundLimit, bandLimit, bareLimit, bareBand] = [0.85, 1, 0.93, 1]
  const cam = camera(shot)
  const [W, H] = shot.frame
  const plane = shot.layers[0]
  const lines = []
  const subject = shot.subject
  const z = cam.focus[2]

  // The plane must stay in front of the lens everywhere in the frame
  const corners = [[0, 0], [W, 0], [0, H], [W, H]]
  if (corners.some(([x, y]) => !unproject(cam, x, y).ok)) lines.push('horizon: part of the frame looks past the plane\'s horizon; raise --distance or lower --tilt')

  // How much of the frame is the UI, and how the blur is spread across it
  let ground = 0, sharp = 0, hits = 0, widest = 0, bare = 0
  const [nx, ny] = [48, 36]
  const [rows, cols] = [new Array(ny).fill(0), new Array(nx).fill(0)]
  // The same counts with bare surface added: nothing to look at, whatever it is made of
  const [rowsN, colsN] = [new Array(ny).fill(0), new Array(nx).fill(0)]
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [sx, sy] = [((i + 0.5) / nx) * W, ((j + 0.5) / ny) * H]
    const hit = unproject(cam, sx, sy)
    if (!hit.ok || !inside(plane, hit)) { ground++; rows[j]++; cols[i]++; rowsN[j]++; colsN[i]++; continue }
    hits++
    if (shot.ink && !hasInk(shot.ink, hit.x, hit.y)) { bare++; rowsN[j]++; colsN[i]++ }
    const c = coc(cam, shot, lens, sx, sy)
    if (c < 1) sharp++
    widest = Math.max(widest, c)
  }
  const total = nx * ny
  if (ground / total > groundLimit) lines.push(`ground: ${Math.round((ground / total) * 100)}% of the frame is empty ground past the UI's edge; raise --zoom, move the focus inward with --at, or show more UI: a larger --viewport, or with --plane a larger surface`)
  else {
    // Under the limit in all, but gathered into a band right across one edge:
    // the UI reads as a card that stops short, not a surface that runs on
    const run = (counts, of) => { let n = 0; while (n < counts.length && counts[n] / of > 0.9) n++; return n / counts.length }
    const bands = [['top', run(rows, nx), '--at higher (a smaller y)'], ['bottom', run([...rows].reverse(), nx), '--at lower (a larger y)'], ['left', run(cols, ny), '--at further left'], ['right', run([...cols].reverse(), ny), '--at further right']]
    const [edge, depth, fix] = bands.sort((a, b) => b[1] - a[1])[0]
    if (depth > bandLimit) lines.push(`ground: an empty band covers the ${edge} ${Math.round(depth * 100)}% of the frame, past the UI's ${edge} edge; raise --zoom, or move the subject with ${fix} so the UI's edge leaves the frame`)
  }
  // Bare surface: window body with no text or controls on it. It counts as UI
  // to the ground check, and blurred it is as empty as the ground
  if (shot.ink && !lines.some((l) => l.startsWith('ground'))) {
    const run = (counts, of) => { let n = 0; while (n < counts.length && counts[n] / of > 0.9) n++; return n / counts.length }
    const bands = [['top', run(rowsN, nx)], ['bottom', run([...rowsN].reverse(), nx)], ['left', run(colsN, ny)], ['right', run([...colsN].reverse(), ny)]].sort((a, b) => b[1] - a[1])
    const pct = (n) => Math.round((n / total) * 100)
    if ((ground + bare) / total > bareLimit) lines.push(`bare: ${pct(ground + bare)}% of the frame has nothing on it (${pct(bare)}% bare surface with no text or controls, ${pct(ground)}% ground); it reads as an empty frame. With --at, place the subject nearer the empty side (what lies on its other side follows it into the frame), raise --zoom, or pick a --look that turns content into the frame`)
    else if (bands[0][1] > bareBand) lines.push(`bare: a band with nothing on it covers the ${bands[0][0]} ${Math.round(bands[0][1] * 100)}% of the frame (bare surface and ground); move the subject with --at so content fills that side, or raise --zoom`)
  }
  if (hits && widest < 4) lines.push(`flat: the widest blur anywhere is ${widest.toFixed(1)}px; nothing reads as depth. Open the lens (a lower --f-stop or --band), go closer, or raise the angle (--tilt, --pan)`)
  // A wide, isolated shot holds every panel readable: depth there is the dark, not the blur
  if (hits && sharp / hits > 0.5 && !lens.isolated) lines.push(`deep focus: ${Math.round((sharp / hits) * 100)}% of the UI is sharp; a wide aperture keeps a narrow band. Lower --band or --f-stop, go closer, or steepen the angle`)

  if (subject) {
    const pts = [[subject.x, subject.y], [subject.x + subject.w, subject.y], [subject.x, subject.y + subject.h], [subject.x + subject.w, subject.y + subject.h]].map(([x, y]) => project(cam, x, y, z))
    const [x0, x1, y0, y1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))]
    const margin = 0.03 * Math.min(W, H)
    const cut = pts.filter((p) => p.x < margin || p.x > W - margin || p.y < margin || p.y > H - margin).length
    if (cut === 4) lines.push('subject: the focus element is outside the frame')
    else if (cut && !shot.subjectBleeds) lines.push(`subject: the focus element is cut by the frame (${cut} of 4 corners out); lower --zoom or move it with --at. A wide row or panel may bleed on purpose: pass --bleed`)
    const span = (x1 - x0) / W
    if (span < 0.14) lines.push(`subject: the focus element spans ${Math.round(span * 100)}% of the frame; it reads as a detail, not the subject. Raise --zoom`)
    // Soft where it must be sharp
    const soft = Math.max(...pts.filter((p) => p.x > 0 && p.x < W && p.y > 0 && p.y < H).map((p) => coc(cam, shot, lens, p.x, p.y, z) ?? 0), 0)
    const mid = project(cam, shot.subject.x + shot.subject.w / 2, shot.subject.y + shot.subject.h / 2, z)
    const core = coc(cam, shot, lens, mid.x, mid.y, z) ?? 0
    if (core > 1.5) lines.push(`soft subject: the middle of the focus element blurs by ${core.toFixed(1)}px; the band of focus has slid off it. Deepen it with --band, or drop a --with that pulls it away`)
    else if (soft > 14 && !shot.subjectBleeds) lines.push(`soft subject: the focus element's corners blur by ${soft.toFixed(1)}px, more than a soft edge; deepen the band of focus with --band, or stop down (a higher --f-stop), or lower the angle (--tilt, --pan)`)
  }

  // Source resolution where it matters: texels per output pixel at the focus point
  const [p0, p1, p2] = [unproject(cam, cam.at[0], cam.at[1], z), unproject(cam, cam.at[0] + 1, cam.at[1], z), unproject(cam, cam.at[0], cam.at[1] + 1, z)]
  if (p0.ok && p1.ok && p2.ok) {
    const perPx = (Math.min(Math.hypot(p1.x - p0.x, p1.y - p0.y), Math.hypot(p2.x - p0.x, p2.y - p0.y)) * source.dpr) / scale
    if (perPx < 0.8) lines.push(`soft source: the capture has ${perPx.toFixed(2)} pixels per output pixel at the focus point, so the sharp part is upscaled. Raise --dpr to ${Math.ceil((source.dpr / perPx) * 0.95)} or lower --zoom or --scale`)
  }
  return lines
}
