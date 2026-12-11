// A clock a recorder can hold. roll.mjs injects it before the page's own code.
//
// Until freeze() it changes nothing: timers, animation frames and CSS motion
// run on the browser's clocks, so the page loads and settles in real time.
// freeze() stops time where it is. From then on it only moves on step(ms):
// timers due by the new time fire in order, one round of animation frames
// runs, and every CSS transition and animation is moved to the new time. So
// each frame of a clip is the scene at an exact time, however long the
// capture and the lens take per frame, and slow motion is just a smaller step.
//
// It drives performance.now, Date, setTimeout/setInterval,
// requestAnimationFrame and document.getAnimations() (CSS transitions, CSS
// animations, Web Animations). It does not drive <video>, GIFs, or motion a
// server pushes; film those with --clock real.
//
// The hold-and-step design follows Stageshow's kit/clock.ts (MIT, see
// NOTICE.md); this one adds the real-time phase before freeze() and takes
// arbitrary step sizes, and is plain JS so it can be injected as is.

/** Self-contained: stringified and injected, so it references nothing outside its body. */
export function lensClock() {
  const w = window
  if (w.__lensClock) return
  const native = {
    setTimeout: w.setTimeout.bind(w),
    clearTimeout: w.clearTimeout.bind(w),
    raf: w.requestAnimationFrame.bind(w),
    caf: w.cancelAnimationFrame.bind(w),
    now: performance.now.bind(performance),
    Date: w.Date,
  }
  let frozen = false
  let vt = 0
  let epoch = 0
  // Far above any native id, so clearTimeout can tell ours from the page's own
  let nextId = 1e9
  let seq = 0
  const timers = new Map()
  let frames = new Map()
  let nativeFrame = 0

  const now = () => (frozen ? vt : native.now())
  const run = (fn, args) => {
    try {
      if (typeof fn === 'function') fn(...args)
    } catch (e) {
      console.error(e)
    }
  }
  const fire = (t) => {
    if (!timers.has(t.id)) return
    if (t.every === null) timers.delete(t.id)
    else {
      t.at += t.every
      t.seq = seq++
      if (!frozen) schedule(t)
    }
    run(t.fn, t.args)
  }
  const schedule = (t) => {
    t.native = native.setTimeout(() => !frozen && fire(t), Math.max(0, t.at - native.now()))
  }
  const arm = (fn, ms, args, every) => {
    const d = Math.max(0, Number(ms) || 0)
    const t = { id: nextId++, at: now() + d, seq: seq++, fn, args, every: every ? Math.max(1, d) : null, native: 0 }
    timers.set(t.id, t)
    if (!frozen) schedule(t)
    return t.id
  }
  w.setTimeout = (fn, ms, ...args) => arm(fn, ms, args, false)
  w.setInterval = (fn, ms, ...args) => arm(fn, ms, args, true)
  w.clearTimeout = w.clearInterval = (id) => {
    const t = timers.get(id)
    if (!t) return native.clearTimeout(id)
    native.clearTimeout(t.native)
    timers.delete(id)
  }
  const flushFrames = (ts) => {
    const due = frames
    frames = new Map()
    for (const fn of due.values()) run(fn, [ts])
  }
  w.requestAnimationFrame = (fn) => {
    const id = nextId++
    frames.set(id, fn)
    if (!frozen && !nativeFrame) nativeFrame = native.raf((ts) => {
      nativeFrame = 0
      if (!frozen) flushFrames(ts)
    })
    return id
  }
  w.cancelAnimationFrame = (id) => void frames.delete(id)
  performance.now = now
  const dateNow = () => (frozen ? Math.floor(epoch + vt) : native.Date.now())
  const VDate = function (...a) {
    if (!new.target) return new native.Date(dateNow()).toString()
    return a.length ? new native.Date(...a) : new native.Date(dateNow())
  }
  Object.assign(VDate, { prototype: native.Date.prototype, now: dateNow, parse: native.Date.parse, UTC: native.Date.UTC })
  w.Date = VDate

  // Queued work (framework renders, effects, promise chains) runs between
  // tasks; a few message round trips let it land before time moves on.
  const tick = () => new Promise((resolve) => {
    const c = new MessageChannel()
    c.port1.onmessage = () => {
      c.port1.close()
      c.port2.close()
      resolve()
    }
    c.port2.postMessage(0)
  })

  // CSS and Web Animations: each is held at rate 0 from the moment it is
  // seen, and its own time is moved by hand with the clock.
  const held = new WeakMap()
  const live = new Set()
  // `fresh`: seen for the first time while time is held, so it began at the
  // held time however long the real clock ran before this scan caught it.
  const scan = (fresh = true) => {
    for (const a of document.getAnimations()) {
      if (held.has(a) || a.playState === 'finished' || a.playState === 'idle') continue
      held.set(a, { local: fresh ? 0 : Number(a.currentTime) || 0, rate: a.playbackRate || 1, born: vt })
      a.playbackRate = 0
      if (fresh) a.currentTime = 0
      live.add(a)
    }
  }
  const settle = async () => {
    for (let i = 0; i < 4; i++) await tick()
    if (frozen) scan()
  }
  const moveAnimations = (from) => {
    scan()
    for (const a of Array.from(live)) {
      const h = held.get(a)
      if (a.playState === 'idle' || a.playState === 'finished') {
        live.delete(a)
        continue
      }
      if (a.playState !== 'paused') h.local += (vt - Math.max(from, h.born)) * h.rate
      const end = a.effect?.getComputedTiming().endTime
      if (typeof end === 'number' && Number.isFinite(end) && h.local >= end) {
        // Pause first, so a pending play task can't restart it on the native timeline
        a.pause()
        a.playbackRate = h.rate
        a.finish()
        live.delete(a)
      } else {
        a.currentTime = h.local
      }
    }
  }

  const stepTo = async (to) => {
    const from = vt
    await settle()
    for (let guard = 0; guard < 10000; guard++) {
      let next = null
      for (const t of timers.values()) if (t.at <= to + 1e-6 && (!next || t.at < next.at || (t.at === next.at && t.seq < next.seq))) next = t
      if (!next) break
      vt = Math.max(vt, next.at)
      fire(next)
      await settle()
    }
    vt = to
    flushFrames(vt)
    await settle()
    moveAnimations(from)
  }

  w.__lensClock = {
    get frozen() {
      return frozen
    },
    now,
    /** Stop time here. Pending timers and animation frames wait for step(). */
    freeze() {
      if (frozen) return
      vt = native.now()
      epoch = native.Date.now() - vt
      frozen = true
      for (const t of timers.values()) native.clearTimeout(t.native)
      if (nativeFrame) native.caf(nativeFrame)
      nativeFrame = 0
      scan(false)
    },
    /** Move time on by `ms` and let the page draw that moment. */
    async step(ms) {
      if (!frozen) throw new Error('freeze() the clock before stepping it')
      if (!(ms >= 0)) throw new RangeError('step wants a non-negative duration')
      await stepTo(vt + ms)
      // Two real frames, so layout and paint reflect the new time before a capture
      await new Promise((resolve) => native.raf(() => native.raf(resolve)))
    },
  }
}

/** The clock as an init script; `frozen` holds time from the page's first line. */
export const clockSource = (frozen = false) => `(${lensClock})()${frozen ? ';window.__lensClock.freeze()' : ''}`
