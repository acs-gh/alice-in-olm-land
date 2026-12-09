import { supabase } from '../supabase'
import { useEffect, useRef, useState } from 'react'

/* Endless runner in the spirit of the Chrome offline dino game, starring an original Alice. */

const W = 800
const H = 240
const GY = 200 // ground line
const AX = 90 // Alice's x (feet)
const GRAV = 2600
const JUMP_V = 820
const BEST_KEY = 'olm_run_best'

const QUOTES = [
  'Curiouser and curiouser!',
  "I'm late, I'm late!",
  'Off with her head!',
  "We're all mad here.",
  'Keep running, little girl!',
  'Mind the mushrooms!',
]

type Kind = 'mush' | 'card' | 'pot'
type Obs = { kind: Kind; x: number; w: number; h: number; lift: number; n: number; suit: string }
type Rgb = [number, number, number]
type Pal = { sky: Rgb; hill: Rgb; ground: Rgb; ink: string; night: boolean }

const PALS: Pal[] = [
  { sky: [191, 232, 255], hill: [150, 210, 160], ground: [126, 200, 110], ink: '#3a2f55', night: false },
  { sky: [246, 193, 216], hill: [190, 150, 200], ground: [130, 165, 120], ink: '#3a2f55', night: false },
  { sky: [29, 27, 75], hill: [52, 48, 110], ground: [58, 92, 82], ink: '#ffffff', night: true },
]
const rgb = (c: Rgb) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

type Api = { jump: () => void; release: () => void; duck: (on: boolean) => void }

function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function saveBest(v: number) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* ignore */ }
}

export function Run() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const api = useRef<Api>({ jump: () => {}, release: () => {}, duck: () => {} })
  const muted = useRef(false)
  const [mute, setMute] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let audio: AudioContext | null = null

    const g = {
      state: 'ready' as 'ready' | 'run' | 'over',
      paused: false,
      y: 0, vy: 0, ducking: false, fast: false, held: false,
      speed: 330, dist: 0, score: 0, best: loadBest(), mile: 0, flash: 0,
      obs: [] as Obs[], sinceSpawn: 0, nextGap: 500,
      clouds: [] as { x: number; y: number; s: number }[],
      stars: [] as { x: number; y: number; r: number }[],
      t: 0, overAt: 0, quote: QUOTES[0], phase: 0,
      cur: { sky: [...PALS[0].sky], hill: [...PALS[0].hill], ground: [...PALS[0].ground] } as { sky: Rgb; hill: Rgb; ground: Rgb },
    }
    for (let i = 0; i < 5; i++) g.clouds.push({ x: rnd(0, W), y: rnd(20, 90), s: rnd(0.7, 1.3) })
    for (let i = 0; i < 40; i++) g.stars.push({ x: rnd(0, W), y: rnd(5, 120), r: rnd(0.6, 1.6) })

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const cssW = canvas.clientWidth || W
      canvas.width = Math.round(cssW * dpr)
      canvas.height = Math.round((cssW * H / W) * dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    /* ---------- sound ---------- */
    function beep(freq: number, dur: number, to?: number, vol = 0.05) {
      if (muted.current) return
      try {
        audio = audio ?? new AudioContext()
        const o = audio.createOscillator()
        const gn = audio.createGain()
        o.type = 'square'
        o.frequency.setValueAtTime(freq, audio.currentTime)
        if (to) o.frequency.exponentialRampToValueAtTime(to, audio.currentTime + dur)
        gn.gain.setValueAtTime(vol, audio.currentTime)
        gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur)
        o.connect(gn).connect(audio.destination)
        o.start()
        o.stop(audio.currentTime + dur)
      } catch { /* ignore */ }
    }

    /* ---------- game logic ---------- */
    function reset() {
      g.y = 0; g.vy = 0; g.ducking = false; g.fast = false
      g.speed = 330; g.dist = 0; g.score = 0; g.mile = 0; g.flash = 0
      g.obs = []; g.sinceSpawn = 0; g.nextGap = 520
    }

    function spawn() {
      const flying = g.score >= 250 && Math.random() < 0.28
      if (flying) {
        g.obs.push({ kind: 'pot', x: W + 30, w: 40, h: 26, lift: 36, n: 1, suit: '' })
      } else if (Math.random() < 0.5) {
        const n = 1 + Math.floor(Math.random() * 3)
        const h = rnd(28, 42)
        g.obs.push({ kind: 'mush', x: W + 30, w: n * 26 - 2, h, lift: 0, n, suit: '' })
      } else {
        g.obs.push({ kind: 'card', x: W + 30, w: 28, h: 56, lift: 0, n: 1, suit: ['♠', '♥', '♦', '♣'][Math.floor(Math.random() * 4)] })
      }
      g.sinceSpawn = 0
      g.nextGap = g.speed * 0.78 + 90 + Math.random() * g.speed * 0.7
    }

    function die() {
      g.state = 'over'
      g.overAt = performance.now()
      g.quote = QUOTES[Math.floor(Math.random() * QUOTES.length)]
      if (g.score > g.best) { g.best = g.score; saveBest(g.best) }
      if (g.score > 0) supabase.rpc('submit_run', { p_score: Math.floor(g.score) }).then(() => {}, () => {})
      beep(260, 0.35, 70, 0.07)
    }

    function hit(): boolean {
      const aw = 24
      const ah = g.ducking && g.y === 0 ? 28 : 50
      const aL = AX - aw / 2, aR = AX + aw / 2
      const aB = GY - g.y - 2, aT = aB - ah
      for (const o of g.obs) {
        const m = o.kind === 'card' ? 4 : 3
        const oL = o.x + m, oR = o.x + o.w - m
        const oB = GY - o.lift - 1, oT = GY - o.lift - o.h + m
        if (aR > oL && aL < oR && aB > oT && aT < oB) return true
      }
      return false
    }

    function update(dt: number) {
      g.t += dt
      // palette
      const target = PALS[g.phase]
      const k = Math.min(1, dt * 1.6)
      for (const key of ['sky', 'hill', 'ground'] as const)
        for (let i = 0; i < 3; i++) g.cur[key][i] += (target[key][i] - g.cur[key][i]) * k
      // clouds drift
      const drift = g.state === 'run' ? g.speed * 0.15 : 12
      for (const c of g.clouds) {
        c.x -= drift * dt
        if (c.x < -80) { c.x = W + rnd(20, 200); c.y = rnd(20, 90) }
      }
      if (g.state !== 'run' || g.paused) return

      g.speed = Math.min(880, g.speed + 7 * dt)
      g.dist += g.speed * dt
      g.score = Math.floor(g.dist * 0.03)
      g.phase = Math.floor(g.score / 400) % PALS.length

      // Alice physics (y is height above the ground)
      if (g.y > 0 || g.vy > 0) {
        g.vy -= GRAV * (g.fast ? 3.4 : 1) * dt
        g.y += g.vy * dt
        if (g.y <= 0) { g.y = 0; g.vy = 0; g.fast = false }
      }

      for (const o of g.obs) o.x -= g.speed * dt
      g.obs = g.obs.filter((o) => o.x + o.w > -30)
      g.sinceSpawn += g.speed * dt
      if (g.sinceSpawn >= g.nextGap) spawn()

      const mile = Math.floor(g.score / 100)
      if (mile > g.mile) { g.mile = mile; g.flash = 0.9; beep(880, 0.08); setTimeout(() => beep(1175, 0.1), 90) }
      if (g.flash > 0) g.flash -= dt

      if (hit()) die()
    }

    /* ---------- drawing ---------- */
    function drawAlice(x: number, y: number, run: boolean, duck: boolean, dead: boolean) {
      ctx.save()
      ctx.translate(x, y)
      if (duck) ctx.scale(1.28, 0.58)
      const f = run ? Math.floor(g.t * 11) % 2 : 0
      // hair (back)
      ctx.fillStyle = '#f2c94c'
      ctx.beginPath(); ctx.ellipse(-2, -42, 11, 14, 0, 0, Math.PI * 2); ctx.fill()
      // legs
      ctx.fillStyle = '#f7f7f7'
      const l1 = run && f === 0 ? 5 : 0
      const l2 = run && f === 1 ? 5 : 0
      ctx.fillRect(-7, -16, 5, 14 - l1)
      ctx.fillRect(2, -16, 5, 14 - l2)
      ctx.fillStyle = '#222'
      ctx.fillRect(-9, -3 - l1, 9, 3)
      ctx.fillRect(0, -3 - l2, 9, 3)
      // dress
      ctx.fillStyle = '#6ab7ee'
      ctx.beginPath(); ctx.moveTo(-6, -38); ctx.lineTo(6, -38); ctx.lineTo(15, -14); ctx.lineTo(-15, -14); ctx.closePath(); ctx.fill()
      // apron
      ctx.fillStyle = '#fff'
      ctx.beginPath(); ctx.moveTo(-4, -34); ctx.lineTo(5, -34); ctx.lineTo(10, -14); ctx.lineTo(-9, -14); ctx.closePath(); ctx.fill()
      // arm
      ctx.strokeStyle = '#ffe0c4'; ctx.lineWidth = 3; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(2, -34); ctx.lineTo(run ? (f ? 11 : 7) : 9, run ? (f ? -28 : -24) : -26); ctx.stroke()
      // head
      ctx.fillStyle = '#ffe0c4'
      ctx.beginPath(); ctx.arc(1, -46, 8.5, 0, Math.PI * 2); ctx.fill()
      // hair front + headband
      ctx.fillStyle = '#f2c94c'
      ctx.beginPath(); ctx.arc(1, -48, 8.8, Math.PI * 1.05, Math.PI * 1.98); ctx.fill()
      ctx.strokeStyle = '#2c4a8c'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(1, -48, 8.4, Math.PI * 1.08, Math.PI * 1.7); ctx.stroke()
      ctx.fillStyle = '#2c4a8c'
      ctx.beginPath(); ctx.arc(-4, -54, 2.6, 0, Math.PI * 2); ctx.fill()
      // eye
      ctx.fillStyle = '#222'
      if (dead) { ctx.fillRect(3, -47, 4, 1.4); ctx.fillRect(4.5, -48.5, 1.4, 4) }
      else { ctx.beginPath(); ctx.arc(5, -46, 1.4, 0, Math.PI * 2); ctx.fill() }
      ctx.restore()
    }

    function drawMush(x: number, h: number) {
      const stem = h * 0.5
      ctx.fillStyle = '#f3e7d3'
      ctx.fillRect(x + 8, GY - stem, 8, stem)
      ctx.fillStyle = '#e0453a'
      ctx.beginPath(); ctx.ellipse(x + 12, GY - stem, 12, h - stem + 2, 0, Math.PI, 0); ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.beginPath(); ctx.arc(x + 7, GY - stem - 5, 2.4, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(x + 16, GY - stem - 8, 2, 0, Math.PI * 2); ctx.fill()
    }

    function drawCard(o: Obs) {
      const top = GY - o.h
      ctx.fillStyle = '#333'
      ctx.fillRect(o.x + 6, GY - 12, 4, 12)
      ctx.fillRect(o.x + o.w - 10, GY - 12, 4, 12)
      ctx.fillStyle = '#fffdf6'
      ctx.strokeStyle = '#333'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.rect(o.x + 1, top, o.w - 2, o.h - 12); ctx.fill(); ctx.stroke()
      ctx.fillStyle = o.suit === '♥' || o.suit === '♦' ? '#d6293e' : '#222'
      ctx.font = 'bold 22px serif'; ctx.textAlign = 'center'
      ctx.fillText(o.suit, o.x + o.w / 2, top + 28)
      ctx.font = 'bold 9px serif'
      ctx.fillText(o.suit, o.x + 7, top + 11)
    }

    function drawPot(o: Obs) {
      const cx = o.x + o.w / 2
      const cy = GY - o.lift - o.h / 2
      const flap = Math.sin(g.t * 22) * 7
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.beginPath(); ctx.ellipse(cx - 4, cy - 12 - flap, 9, 4, -0.5, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.ellipse(cx + 6, cy - 12 + flap, 9, 4, 0.5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#7a5bd6'
      ctx.beginPath(); ctx.ellipse(cx, cy, 15, 11, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#5b3fd0'
      ctx.fillRect(cx - 6, cy - 13, 12, 4)
      ctx.strokeStyle = '#7a5bd6'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(cx - 16, cy, 6, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx + 13, cy - 3); ctx.lineTo(cx + 21, cy - 9); ctx.stroke()
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 4, cy - 2, 8, 3)
    }

    function draw() {
      const s = canvas.width / W
      ctx.setTransform(s, 0, 0, s, 0, 0)
      const pal = PALS[g.phase]
      // sky
      ctx.fillStyle = rgb(g.cur.sky); ctx.fillRect(0, 0, W, H)
      if (pal.night) {
        ctx.fillStyle = '#fff'
        for (const st of g.stars) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(g.t * 2 + st.x); ctx.fillRect(st.x, st.y, st.r, st.r) }
        ctx.globalAlpha = 1
        ctx.fillStyle = '#f6f1c8'; ctx.beginPath(); ctx.arc(690, 50, 18, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = rgb(g.cur.sky); ctx.beginPath(); ctx.arc(698, 45, 16, 0, Math.PI * 2); ctx.fill()
      } else {
        ctx.fillStyle = g.phase === 1 ? '#ffb3a0' : '#ffe27a'
        ctx.beginPath(); ctx.arc(690, 52, 20, 0, Math.PI * 2); ctx.fill()
      }
      // clouds
      ctx.fillStyle = pal.night ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)'
      for (const c of g.clouds) {
        ctx.beginPath()
        ctx.ellipse(c.x, c.y, 34 * c.s, 11 * c.s, 0, 0, Math.PI * 2)
        ctx.ellipse(c.x + 22 * c.s, c.y - 7 * c.s, 22 * c.s, 11 * c.s, 0, 0, Math.PI * 2)
        ctx.ellipse(c.x - 20 * c.s, c.y - 4 * c.s, 18 * c.s, 9 * c.s, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      // hills
      ctx.fillStyle = rgb(g.cur.hill)
      ctx.beginPath(); ctx.moveTo(0, GY)
      const off = g.dist * 0.25
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, GY - 26 - 16 * Math.sin((x + off) / 85) - 8 * Math.sin((x + off) / 33))
      ctx.lineTo(W, GY); ctx.closePath(); ctx.fill()
      // ground
      ctx.fillStyle = rgb(g.cur.ground); ctx.fillRect(0, GY, W, H - GY)
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, GY, W, 2)
      ctx.fillStyle = 'rgba(0,0,0,0.18)'
      for (let i = 0; i < 18; i++) {
        const gx = ((i * 97 - g.dist) % (W + 60) + (W + 60)) % (W + 60) - 30
        ctx.fillRect(gx, GY + 10 + (i % 3) * 9, 8 + (i % 4) * 3, 2)
      }
      // obstacles
      for (const o of g.obs) {
        if (o.kind === 'mush') for (let i = 0; i < o.n; i++) drawMush(o.x + i * 26, o.h)
        else if (o.kind === 'card') drawCard(o)
        else drawPot(o)
      }
      // Alice
      const onGround = g.y === 0
      drawAlice(AX, GY - g.y, g.state === 'run' && onGround && !g.paused, g.ducking && onGround && g.state === 'run', g.state === 'over')
      // HUD
      ctx.textAlign = 'right'; ctx.font = 'bold 18px monospace'
      const blink = g.flash > 0 && Math.floor(g.flash * 8) % 2 === 0
      ctx.fillStyle = pal.ink
      const sc = String(g.score).padStart(5, '0')
      ctx.globalAlpha = 0.7
      ctx.fillText('HI ' + String(g.best).padStart(5, '0'), W - 110, 28)
      ctx.globalAlpha = 1
      if (!blink) ctx.fillText(sc, W - 16, 28)
      // overlays
      ctx.textAlign = 'center'
      if (g.state === 'ready') {
        ctx.font = 'bold 24px Georgia, serif'; ctx.fillStyle = pal.ink
        ctx.fillText('Wonderland Run', W / 2, 80)
        ctx.font = '16px sans-serif'
        ctx.fillText('Press SPACE or tap to run · ↓ to duck', W / 2, 108)
      } else if (g.state === 'over') {
        ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = pal.ink
        ctx.fillText('GAME OVER', W / 2, 78)
        ctx.font = 'italic 17px Georgia, serif'
        ctx.fillText('“' + g.quote + '”', W / 2, 104)
        ctx.font = '15px sans-serif'
        ctx.fillText('Press SPACE or tap to try again', W / 2, 128)
      } else if (g.paused) {
        ctx.font = 'bold 22px Georgia, serif'; ctx.fillStyle = pal.ink
        ctx.fillText('Paused · press SPACE or tap', W / 2, 90)
      }
    }

    function loop(now: number) {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      update(dt)
      draw()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    /* ---------- input ---------- */
    function startRun() {
      reset()
      g.state = 'run'
      g.paused = false
    }
    function jump() {
      if (g.state === 'over') {
        if (performance.now() - g.overAt < 400) return
        startRun()
      } else if (g.state === 'ready') {
        startRun()
      }
      if (g.paused) { g.paused = false; return }
      g.held = true
      if (g.y === 0 && g.state === 'run') {
        g.vy = JUMP_V; g.y = 0.01; g.ducking = false; g.fast = false
        beep(520, 0.12, 900)
      }
    }
    function release() {
      g.held = false
      if (g.vy > 320) g.vy = 320 // short hop when the key is released early
    }
    function duck(on: boolean) {
      g.ducking = on
      g.fast = on && g.y > 0
      if (on && g.y > 0) g.fast = true
    }
    api.current = { jump, release, duck }

    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    const onDown = (e: KeyboardEvent) => {
      if (isTyping(e)) return
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault()
        if (!e.repeat) jump()
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault()
        duck(true)
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release()
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') duck(false)
    }
    const onHide = () => { if (document.hidden && g.state === 'run') g.paused = true }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    document.addEventListener('visibilitychange', onHide)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      document.removeEventListener('visibilitychange', onHide)
      try { audio?.close() } catch { /* ignore */ }
    }
  }, [])

  return (
    <section className="screen">
      <h2 className="title">Wonderland Run 🏃‍♀️</h2>
      <p className="muted center">Keep Alice running through Wonderland. Jump over the mushrooms and card soldiers, duck under the flying teapots. It never ends, until she hits something.</p>
      <canvas
        ref={canvasRef}
        className="run-canvas"
        onPointerDown={(e) => { e.preventDefault(); api.current.jump() }}
        onPointerUp={() => api.current.release()}
        onPointerLeave={() => api.current.release()}
      />
      <div className="run-controls">
        <button
          className="btn btn-primary run-btn"
          onPointerDown={(e) => { e.preventDefault(); api.current.jump() }}
          onPointerUp={() => api.current.release()}
          onPointerLeave={() => api.current.release()}
        >⬆ Jump</button>
        <button
          className="btn btn-ghost run-btn"
          onPointerDown={(e) => { e.preventDefault(); api.current.duck(true) }}
          onPointerUp={() => api.current.duck(false)}
          onPointerLeave={() => api.current.duck(false)}
        >⬇ Duck</button>
        <button
          className="btn btn-ghost small"
          onClick={() => { muted.current = !muted.current; setMute(muted.current) }}
          title="Sound on/off"
        >{mute ? '🔇' : '🔊'}</button>
      </div>
      <p className="tiny center">Space / ↑ to jump (hold for a higher jump) · ↓ to duck</p>
    </section>
  )
}
