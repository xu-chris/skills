// The lens: one WebGL2 fragment shader that draws the finished shot from a
// flat capture of the UI. It runs in a blank page of the same headless Chrome
// that took the capture, so there is nothing else to install.
//
// For every output pixel and every layer (the plane, then each lifted
// element, lowest first) it:
//   1. unprojects the pixel onto that layer's plane (optics.mjs has the math),
//   2. sizes the circle of confusion there: nothing inside the band of focus
//      area; outside it, depth from the focal plane times the aperture, plus a
//      blur that grows with depth either side of the band,
//   3. gathers the capture over a disc of that radius (a golden-angle spiral,
//      so out-of-focus points become discs the way a wide-open lens draws
//      them, not gaussian smudges), each tap unprojected on its own and read
//      from a mip level that matches the area it stands for,
//   4. masks it with a rounded-box signed distance field: the plane's own
//      corners, or the lifted element's border box. The same SDFs give the
//      lifted element's shadow and the footprint of the under-blur.
// Layers composite in linear light; then the ground, the vignette, a little
// grain (which also dithers the dark gradients) and the sRGB encode.
//
// Background first. A lifted element is cut from the capture; the plane under
// it comes from a second capture taken with the raised elements hidden (slot
// 1), so the sliver that parallax reveals is the real page. Without that
// second capture (a plain image) the plane under its footprint is filled from
// just outside the element's edge and blurred, so the sliver shows soft
// surroundings instead of a second copy of the element.

export const MAX_LAYERS = 6

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
#define MAXL ${MAX_LAYERS}
#define MAXTAPS 160
out vec4 outColor;
uniform sampler2D uTex;
uniform sampler2D uUnderTex;  // the same capture with the raised elements hidden: the surface beneath them
uniform float uHasUnder;
uniform vec2 uTexSize;      // capture, in its own pixels
uniform float uDpr;         // capture pixels per plane CSS px
uniform vec2 uRes;          // canvas pixels
uniform float uScale;       // canvas pixels per frame CSS px
uniform vec3 uR1, uR2, uR3; // columns of the rotation
uniform float uD, uF, uZoom;
uniform vec4 uBand;         // the band of focus: its direction in the frame, half-depth, half-length
uniform vec2 uMid;          // its middle, in the frame
uniform vec2 uAt;
uniform vec3 uFocus;        // focus point on the plane, and the focal height
uniform vec4 uRect[MAXL];   // x, y, w, h on the plane
uniform vec2 uShape[MAXL];  // corner radius, height of its top above the plane
uniform int uCount;
uniform float uAperture, uEdge, uUnder, uReach, uMaxBlur;
uniform int uTaps;
uniform vec2 uVignette;     // strength, start
uniform vec3 uGround;       // linear
uniform float uGrain, uSeed, uShadow, uSpread;
uniform float uLight, uFade; // light that falls off away from the band; the frame's exposure (a fade up)

// iquilezles.org/articles/distfunctions2d: a box with rounded corners
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float sdLayer(int i, vec2 p) {
  vec4 rc = uRect[i];
  return sdRoundBox(p - rc.xy - rc.zw * 0.5, rc.zw * 0.5, min(uShape[i].x, min(rc.z, rc.w) * 0.5));
}
vec2 gradLayer(int i, vec2 p) {
  vec2 e = vec2(0.75, 0.0);
  vec2 g = vec2(sdLayer(i, p + e.xy) - sdLayer(i, p - e.xy), sdLayer(i, p + e.yx) - sdLayer(i, p - e.yx));
  return dot(g, g) > 1e-8 ? normalize(g) : vec2(0.0, 1.0);
}

// Frame offset from the focus point -> plane offset (xy), depth (z), in front of the lens (w)
vec4 unproject(vec2 q, float k) {
  vec2 m0 = vec2(uR1.x + q.x * uR1.z / uF, uR1.y + q.y * uR1.z / uF);
  vec2 m1 = vec2(uR2.x + q.x * uR2.z / uF, uR2.y + q.y * uR2.z / uF);
  vec2 b = q * (uD - k * uR3.z) / uF - k * uR3.xy;
  float det = m0.x * m1.y - m1.x * m0.y;
  if (abs(det) < 1e-6) return vec4(0.0);
  vec2 ab = vec2(b.x * m1.y - m1.x * b.y, m0.x * b.y - b.x * m0.y) / det;
  float z = uR1.z * ab.x + uR2.z * ab.y + uR3.z * k;
  return vec4(ab, z, uD - z > 1.0 ? 1.0 : 0.0);
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  vec2 q = frag - uAt;
  float spin = hash(gl_FragCoord.xy + uSeed) * 6.2831853;
  vec3 acc = vec3(0.0);
  float accA = 0.0;

  for (int L = 0; L < MAXL; L++) {
    if (L >= uCount) break;
    float top = uShape[L].y;
    float k = top - uFocus.z;
    vec4 hit = unproject(q, k);
    if (hit.w < 0.5) continue;
    vec2 p = uFocus.xy + hit.xy;

    // Capture pixels per canvas pixel here, for the mip level and the mask's edge
    vec4 hx = unproject(q + vec2(1.0, 0.0), k), hy = unproject(q + vec2(0.0, 1.0), k);
    float perCss = max(length(hx.xy - hit.xy), length(hy.xy - hit.xy)); // plane px per frame px
    float aa = max(perCss / uScale, 1e-3);
    float sdHere = sdLayer(L, p);
    // Nothing of a small layer reaches this pixel: skip its whole gather
    if (L > 0 && sdHere > uMaxBlur * perCss * 1.3 + 3.0) continue;

    // What sits above this layer here: its footprint (under-blur) and its shadow
    float under = 0.0, light = 1.0;
    for (int M = L + 1; M < MAXL; M++) {
      if (M >= uCount) break;
      float gap = uShape[M].y - top;
      if (gap <= 0.0) continue;
      under = max(under, 1.0 - smoothstep(-4.0, max(uReach, 1.0), sdLayer(M, p)));
      // A broad, dark shadow carries the depth: wide and soft, falling down-right of the element
      float soft = 6.0 + gap * 1.1 + uSpread;
      float thrown = 1.0 - smoothstep(-soft * 0.5, soft * 1.5, sdLayer(M, p - vec2(0.18, 0.62) * (gap + uSpread * 0.4)));
      thrown *= thrown;
      float contact = 1.0 - smoothstep(-2.0, 5.0 + gap * 0.25, sdLayer(M, p - vec2(0.0, 0.12) * gap));
      light *= 1.0 - uShadow * max(thrown * 0.85, contact * 0.55);
    }

    // Thin lens: the blur disc is A * |Z - Z0| / Z, with object distance Z = uD - hit.z.
    // So what is nearer than the focal plane blurs faster than what is farther
    float thin = uD / max(uD - hit.z, uD * 0.25);
    // A flat-field lens over a tilted surface is sharp where the surface meets the
    // focal plane: a band across the frame, not a spot. Its depth is how far a point
    // is from that plane; along the band only a slow falloff toward the frame's sides
    float r = length(vec2(abs(hit.z) / uBand.z, abs(dot(frag - uMid, uBand.xy)) / uBand.w));
    // A thin lens has no window of perfect focus: the disc grows from the focal plane on, linearly
    float open = 1.0;
    float field = uEdge * smoothstep(0.9, 3.0, r);
    // A key light on the subject: the band is lit in full, and the surface falls
    // into the dark with distance from it, in front and behind
    // (a pool around the subject: across the band it falls off too, sooner than focus does)
    float pool = length(vec2(abs(hit.z) / uBand.z, abs(dot(frag - uMid, uBand.xy)) / (uBand.w * 0.42)));
    float away = max(pool - 0.8, 0.0);
    light *= mix(1.0, 1.0 / (1.0 + 0.9 * away * away), uLight);
    float c = min(uMaxBlur, open * uAperture * uZoom * abs(hit.z) / 100.0 * thin + field + uUnder * under);
    if (L > 0 && sdHere > c * perCss * 1.3 + 3.0) continue;

    float cpx = c * uScale;
    int n = cpx < 0.7 ? 1 : int(clamp(10.0 + cpx * cpx * 0.55, 10.0, float(uTaps)));
    float lod = max(0.0, log2(max(perCss * uDpr / uScale, c * perCss * uDpr * sqrt(3.14159 / float(n)))) - 0.35);

    vec4 sum = vec4(0.0);
    float weight = 0.0;
    for (int i = 0; i < MAXTAPS; i++) {
      if (i >= n) break;
      vec2 o = vec2(0.0);
      float t = (float(i) + 0.5) / float(n);
      // A disc with a softened rim: lens-shaped, without the doubled edges a
      // hard disc gives thin type
      float wt = n > 1 ? 1.0 - 0.8 * t : 1.0;
      weight += wt;
      if (n > 1) {
        float a = float(i) * 2.39996323 + spin;
        o = c * 1.12 * sqrt(t) * vec2(cos(a), sin(a));
      }
      vec4 h = unproject(q + o, k);
      if (h.w < 0.5) continue;
      vec2 pp = uFocus.xy + h.xy;
      float m = clamp(0.5 - sdLayer(L, pp) / aa, 0.0, 1.0);
      if (m <= 0.0) continue;
      // Under a lifted element, read from just outside its edge instead, and
      // coarsely: every point along the edge's normal lands on the same spot,
      // which would draw streaks if it were read sharp
      float tapLod = lod;
      // With the surface beneath on hand there is nothing to fill in
      bool beneath = L == 0 && uHasUnder > 0.5;
      for (int M = L + 1; M < MAXL; M++) {
        if (M >= uCount || beneath) break;
        if (uShape[M].y <= top) continue;
        // Only as far as the lift can uncover: none at all for a popover left in the plane
        float band = min(12.0, (uShape[M].y - top) * 1.2);
        if (band < 0.5) continue;
        float sd = sdLayer(M, pp);
        if (sd < band) {
          pp += gradLayer(M, pp) * (band - sd);
          tapLod = max(tapLod, log2(uDpr * 44.0));
        }
      }
      vec3 texel = beneath ? textureLod(uUnderTex, pp * uDpr / uTexSize, tapLod).rgb : textureLod(uTex, pp * uDpr / uTexSize, tapLod).rgb;
      sum += vec4(texel, 1.0) * m * wt;
    }
    sum /= weight;
    sum.rgb *= light;

    acc = sum.rgb + acc * (1.0 - sum.a);
    accA = sum.a + accA * (1.0 - sum.a);
  }

  vec3 col = acc + uGround * (1.0 - accA);

  // Vignette, centered between the frame and the subject so the subject keeps the light
  vec2 vc = mix(uRes * 0.5 / uScale, uAt, 0.6);
  float vr = length((frag - vc) / (uRes / uScale)) * 1.41421356;
  float v = smoothstep(uVignette.y, 1.08, vr);
  float dim = 1.0 - uVignette.x * v;
  col *= dim * dim * uFade * uFade;

  vec3 enc = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  float lum = dot(enc, vec3(0.299, 0.587, 0.114));
  float g = hash(gl_FragCoord.xy * 1.37 + uSeed * 17.0) + hash(gl_FragCoord.yx * 0.91 + uSeed * 31.0) - 1.0;
  enc += g * (uGrain * (0.35 + 0.65 * (1.0 - abs(2.0 * lum - 1.0))) + 0.6 / 255.0);
  outColor = vec4(clamp(enc, 0.0, 1.0), 1.0);
}`

// Runs in the lens page. Self-contained: it is stringified and injected.
function runtime(FRAGMENT, MAX_LAYERS) {
  let canvas, gl, program, tex
  let sum = null, summed = false   // motion blur: the average of a frame's samples
  const loc = {}
  let texSize = [1, 1]
  const texs = [null, null]
  const U = (name) => (loc[name] ??= gl.getUniformLocation(program, name))
  const srgb = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

  window.__lens = {
    init(width, height) {
      canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      document.body.replaceChildren(canvas)
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
      if (!gl) throw new Error('This Chrome has no WebGL2. Lensshot needs it for the lens; try a current Google Chrome, or set CHROME_PATH.')
      const compile = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`lens shader: ${gl.getShaderInfoLog(s)}`)
        return s
      }
      program = gl.createProgram()
      gl.attachShader(program, compile(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'))
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT))
      gl.bindAttribLocation(program, 0, 'p')
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`lens program: ${gl.getProgramInfoLog(program)}`)
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.viewport(0, 0, width, height)
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      return { maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE), renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown' }
    },

    // The flat capture, as an sRGB texture with mipmaps (filtering happens in linear light)
    // slot 1 is the surface beneath the raised elements; it is used by a render that asks for it
    async setImage(base64, mime = 'image/png', slot = 0) {
      const blob = await (await fetch(`data:${mime};base64,${base64}`)).blob()
      const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
      if (bitmap.width > max || bitmap.height > max) throw new Error(`The capture is ${bitmap.width}x${bitmap.height}px, over this GPU's ${max}px texture limit. Lower --dpr or --viewport.`)
      gl.activeTexture(gl.TEXTURE0 + slot)
      if (!texs[slot]) {
        texs[slot] = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, texs[slot])
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      }
      gl.bindTexture(gl.TEXTURE_2D, texs[slot])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
      gl.generateMipmap(gl.TEXTURE_2D)
      if (slot === 0) texSize = [bitmap.width, bitmap.height]
      bitmap.close()
      return { width: texSize[0], height: texSize[1] }
    },

    // u: { cam:{R,d,f,at,focus,band}, zoom, dpr, scale, layers:[{x,y,w,h,r,z}], lens:{...}, seed }
    render(u) {
      const { cam, lens } = u
      gl.uniform1i(U('uTex'), 0)
      gl.uniform1i(U('uUnderTex'), texs[1] ? 1 : 0)
      gl.uniform1f(U('uHasUnder'), u.under && texs[1] ? 1 : 0)
      gl.uniform2f(U('uTexSize'), texSize[0], texSize[1])
      gl.uniform1f(U('uDpr'), u.dpr)
      gl.uniform2f(U('uRes'), canvas.width, canvas.height)
      gl.uniform1f(U('uScale'), u.scale)
      const R = cam.R
      gl.uniform3f(U('uR1'), R[0][0], R[1][0], R[2][0])
      gl.uniform3f(U('uR2'), R[0][1], R[1][1], R[2][1])
      gl.uniform3f(U('uR3'), R[0][2], R[1][2], R[2][2])
      gl.uniform1f(U('uD'), cam.d)
      gl.uniform1f(U('uF'), cam.f)
      gl.uniform1f(U('uZoom'), u.zoom)
      gl.uniform4f(U('uBand'), cam.band.x, cam.band.y, cam.band.depth, cam.band.length)
      gl.uniform2f(U('uMid'), cam.band.cx, cam.band.cy)
      gl.uniform2f(U('uAt'), cam.at[0], cam.at[1])
      gl.uniform3f(U('uFocus'), cam.focus[0], cam.focus[1], cam.focus[2])
      const layers = u.layers.slice(0, MAX_LAYERS)
      const rects = new Float32Array(MAX_LAYERS * 4)
      const shapes = new Float32Array(MAX_LAYERS * 2)
      layers.forEach((l, i) => {
        rects.set([l.x, l.y, l.w, l.h], i * 4)
        shapes.set([l.r || 0, l.z || 0], i * 2)
      })
      gl.uniform4fv(U('uRect'), rects)
      gl.uniform2fv(U('uShape'), shapes)
      gl.uniform1i(U('uCount'), layers.length)
      gl.uniform1f(U('uAperture'), cam.lens.aperture)
      gl.uniform1f(U('uEdge'), lens.edge)
      gl.uniform1f(U('uUnder'), lens.under)
      gl.uniform1f(U('uReach'), lens.reach)
      gl.uniform1f(U('uMaxBlur'), lens.maxBlur)
      gl.uniform1i(U('uTaps'), Math.min(160, Math.max(10, lens.taps)))
      gl.uniform2f(U('uVignette'), lens.vignette, lens.vignetteStart)
      const hex = lens.ground.replace('#', '')
      const rgb = [0, 2, 4].map((i) => srgb(parseInt(hex.slice(i, i + 2), 16) / 255))
      gl.uniform3f(U('uGround'), rgb[0], rgb[1], rgb[2])
      gl.uniform1f(U('uGrain'), lens.grain)
      gl.uniform1f(U('uSeed'), u.seed ?? 0)
      gl.uniform1f(U('uLight'), lens.key ?? 0)
      gl.uniform1f(U('uFade'), u.fade ?? 1)
      gl.uniform1f(U('uShadow'), lens.shadow)
      gl.uniform1f(U('uSpread'), lens.spread)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.finish()
      // Motion blur: an open shutter sees every instant of its exposure. Sample k of a frame is averaged
      // into the ones before it, and the frame is read from that sum
      summed = u.sample !== undefined
      if (summed) {
        if (!sum) { sum = document.createElement('canvas'); sum.width = canvas.width; sum.height = canvas.height }
        const g = sum.getContext('2d')
        g.globalAlpha = 1 / (u.sample + 1)
        g.drawImage(canvas, 0, 0)
      }
    },

    async read(type = 'image/png', quality) {
      const blob = await new Promise((resolve) => (summed ? sum : canvas).toBlob(resolve, type, quality))
      const data = await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(blob)
      })
      return data.slice(data.indexOf(',') + 1)
    },
  }
}

/** Open the lens in a blank page of `browser`, with a canvas of width x height pixels. */
export async function openLens(browser, width, height) {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setContent('<!doctype html><body style="margin:0;background:#000">')
  await page.evaluate(`(${runtime})(${JSON.stringify(FRAGMENT)}, ${MAX_LAYERS})`)
  const info = await page.evaluate(([w, h]) => window.__lens.init(w, h), [width, height])
  return {
    info,
    page,
    /** Load a capture (PNG or JPEG bytes). */
    setImage: (buffer, mime, slot = 0) => page.evaluate(([b, m, s]) => window.__lens.setImage(b, m, s), [buffer.toString('base64'), mime || 'image/png', slot]),
    /** Draw one frame. */
    render: (uniforms) => page.evaluate((u) => window.__lens.render(u), uniforms),
    /** The canvas as encoded image bytes. */
    read: async (type, quality) => Buffer.from(await page.evaluate(([t, q]) => window.__lens.read(t, q), [type, quality]), 'base64'),
    close: () => page.close(),
  }
}
