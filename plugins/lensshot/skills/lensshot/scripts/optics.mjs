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
// + edge * smoothstep(0.9, 3, rho)       and with distance from the focus area
// + under * footprint                    optional: the plane beneath a lifted element
//
// The focus area is an oval in the frame, around the subject. rho is the
// distance from its center in units of its radii (1 on its rim), and
// w = smoothstep(0.8, 2.6, rho): inside the oval everything is sharp, whatever
// its depth; outside, depth of field fades in. So the subject's own far
// corners soften a little and it sits in its surroundings, and what lies
// beside it at the same depth does not stay razor sharp across the frame.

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
  // No angle at all: focus, vignette and field blur only
  flat: { tilt: 0, pan: 0, spin: 0, distance: 2400 },
}

export const DEFAULTS = {
  look: 'rise',
  at: [0.5, 0.5],
  aperture: 7,
  oval: 0.8,
  edge: 6,
  under: 0,
  reach: 240,
  lift: 0,
  maxBlur: 30,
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
  const focusZ = shot.layers.reduce((z, l, i) => (i && inside(l, shot.focus) ? Math.max(z, l.z) : z), 0)
  const [W, H] = shot.frame
  const cam = { R, d: shot.distance, f: shot.zoom * shot.distance, at: [shot.at[0] * W, shot.at[1] * H], focus: [shot.focus.x, shot.focus.y, focusZ] }
  // The focus area: an oval over the subject as it appears in the frame,
  // stretched to take in the center of each piece of context (a popover's
  // trigger), then drawn in by `oval` so the subject's corners fall outside it.
  const s = shot.subject
  const pts = s ? [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h]].map(([x, y]) => project(cam, x, y, focusZ)) : []
  for (const k of shot.keep || []) pts.push(project(cam, k.x + k.w / 2, k.y + k.h / 2, 0))
  const k = shot.oval ?? DEFAULTS.oval
  let oval = { x: cam.at[0], y: cam.at[1], rx: 0.2 * W * k / DEFAULTS.oval, ry: 0.17 * H * k / DEFAULTS.oval }
  if (pts.length) {
    const [x0, x1, y0, y1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))]
    oval = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rx: Math.min(0.45 * W, Math.max(0.1 * W, ((x1 - x0) / 2) * k)), ry: Math.min(0.45 * H, Math.max(0.1 * H, ((y1 - y0) / 2) * k)) }
  }
  // Context must land inside the sharp part: slide the oval toward it until it does
  for (const c of shot.keep || []) {
    const p = project(cam, c.x + c.w / 2, c.y + c.h / 2, 0)
    const r = Math.hypot((p.x - oval.x) / oval.rx, (p.y - oval.y) / oval.ry)
    if (r > 0.8) { const m = 1 - 0.8 / r; oval.x += (p.x - oval.x) * m; oval.y += (p.y - oval.y) * m }
  }
  return { ...cam, oval }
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

/** Distance from the focus area's center in units of its radii: under 1 inside the oval. */
export const rho = (cam, sx, sy) => Math.hypot((sx - cam.oval.x) / cam.oval.rx, (sy - cam.oval.y) / cam.oval.ry)

/** Blur radius in output CSS px at a frame position, for the plane at height z (no under-blur). */
export function coc(cam, shot, lens, sx, sy, z = 0) {
  const hit = unproject(cam, sx, sy, z)
  if (!hit.ok) return null
  const r = rho(cam, sx, sy)
  return Math.min(lens.maxBlur, (smooth(0.8, 2.6, r) * lens.aperture * shot.zoom * Math.abs(hit.depth) * thin(cam, hit.depth)) / 100 + lens.edge * smooth(0.9, 3, r))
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
export function judge(shot, lens, source, scale) {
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
  let ground = 0, sharp = 0, hits = 0, widest = 0
  const [nx, ny] = [48, 36]
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [sx, sy] = [((i + 0.5) / nx) * W, ((j + 0.5) / ny) * H]
    const hit = unproject(cam, sx, sy)
    if (!hit.ok || !inside(plane, hit)) { ground++; continue }
    hits++
    const c = coc(cam, shot, lens, sx, sy)
    if (c < 1) sharp++
    widest = Math.max(widest, c)
  }
  const total = nx * ny
  if (ground / total > 0.3) lines.push(`ground: ${Math.round((ground / total) * 100)}% of the frame is empty ground past the UI's edge; raise --zoom, move the focus inward with --at, or capture a larger --viewport`)
  if (hits && widest < 4) lines.push(`flat: the widest blur anywhere is ${widest.toFixed(1)}px; nothing reads as depth. Raise --aperture or --tilt`)
  if (hits && sharp / hits > 0.5) lines.push(`deep focus: ${Math.round((sharp / hits) * 100)}% of the UI is sharp; a wide aperture keeps a narrow band. Raise --aperture or --edge`)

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
    if (core > 1.5) lines.push(`soft subject: the middle of the focus element blurs by ${core.toFixed(1)}px; the focus area has slid off it. Widen it with --oval, or drop a --with that pulls it away`)
    else if (soft > 14 && !shot.subjectBleeds) lines.push(`soft subject: the focus element's corners blur by ${soft.toFixed(1)}px, more than a soft edge; widen the focus area with --oval, or lower --aperture or --tilt`)
  }

  // Source resolution where it matters: texels per output pixel at the focus point
  const [p0, p1, p2] = [unproject(cam, cam.at[0], cam.at[1], z), unproject(cam, cam.at[0] + 1, cam.at[1], z), unproject(cam, cam.at[0], cam.at[1] + 1, z)]
  if (p0.ok && p1.ok && p2.ok) {
    const perPx = (Math.min(Math.hypot(p1.x - p0.x, p1.y - p0.y), Math.hypot(p2.x - p0.x, p2.y - p0.y)) * source.dpr) / scale
    if (perPx < 0.8) lines.push(`soft source: the capture has ${perPx.toFixed(2)} pixels per output pixel at the focus point, so the sharp part is upscaled. Raise --dpr to ${Math.ceil((source.dpr / perPx) * 0.95)} or lower --zoom or --scale`)
  }
  return lines
}
