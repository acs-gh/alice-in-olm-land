import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase'
import type { Character, GameData, Line } from '../types'
import { compare, PASS, tokens } from '../lib/match'
import { Avatar } from './Avatar'

/* eslint-disable @typescript-eslint/no-explicit-any */
const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

type Phase = 'idle' | 'playing' | 'listening' | 'retry' | 'done'

// Browser voices used only when no recording or ElevenLabs audio is available.
const PITCH: Record<string, number> = { alice: 1.4, coelho: 1.2, chapeleiro: 0.9, lebre: 1.1, gato: 0.8, rainha: 1.3, rei: 0.7, lagarta: 0.6, dorminhoco: 0.5 }

function browserSpeak(text: string, charId: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'
    u.pitch = PITCH[charId] ?? 1
    u.rate = 0.95
    const en = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
    if (en.length) u.voice = en[Math.abs([...charId].reduce((a, c) => a + c.charCodeAt(0), 0)) % en.length]
    u.onend = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

// Recording the actor's voice at the same time as speech recognition can leave recognition deaf in some browsers.
const NO_RECORDING = true

const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='

// one Audio element for the whole rehearsal: it is unlocked inside the click, so later plays are never blocked
function playUrl(url: string, audioRef: React.MutableRefObject<HTMLAudioElement | null>): Promise<boolean> {
  return new Promise((resolve) => {
    const a = audioRef.current ?? new Audio()
    audioRef.current = a
    a.onended = () => resolve(true)
    a.onerror = () => resolve(false)
    a.src = url
    a.play().catch(() => resolve(false))
  })
}

export function Rehearsal({ data, me }: { data: GameData; me: Character }) {
  const scenes = useMemo(() => Array.from(new Set(data.lines.map((l) => l.scene))), [data.lines])
  const [scene, setScene] = useState(scenes[0] ?? 1)
  const lines = useMemo(() => data.lines.filter((l) => l.scene === scene), [data.lines, scene])
  const [phase, setPhase] = useState<Phase>('idle')
  const [idx, setIdx] = useState(0)
  const [peek, setPeek] = useState(false)
  const [said, setSaid] = useState('')
  const [recError, setRecErrorState] = useState('')
  const recErrRef = useRef('')
  const setRecError = (m: string) => { recErrRef.current = m; setRecErrorState(m) }
  const [hits, setHits] = useState<boolean[] | null>(null)
  const [msg, setMsg] = useState('')
  const [passed, setPassed] = useState<Set<number>>(new Set())
  const [typed, setTyped] = useState('')
  const [sources, setSources] = useState('')

  const run = useRef(0)
  const skip = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const recRef = useRef<any>(null)
  const typedResolve = useRef<((t: string) => void) | null>(null)
  const stopListening = useRef<(() => void) | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const recUrls = useRef<Map<number, string>>(new Map())
  const ttsCache = useRef<Map<number, Promise<string | null>>>(new Map())
  const ttsOff = useRef(false)
  const micReady = useRef<Promise<void>>(Promise.resolve())
  const blobCache = useRef<Map<string, Promise<string | null>>>(new Map())
  const recReady = useRef<PromiseLike<void>>(Promise.resolve())

  // downloads the audio once and keeps it in memory so playback starts instantly
  function toBlobUrl(url: string): Promise<string | null> {
    let p = blobCache.current.get(url)
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => URL.createObjectURL(b)).catch(() => null)
      blobCache.current.set(url, p)
    }
    return p
  }

  async function prepare(l: Line): Promise<{ url: string; kind: string } | null> {
    await recReady.current
    const rec = recUrls.current.get(l.id)
    if (rec) { const u = await toBlobUrl(rec); if (u) return { url: u, kind: 'actor recording' } }
    const t = await fetchTts(l)
    if (t) { const u = await toBlobUrl(t); if (u) return { url: u, kind: 'AI voice' } }
    return null
  }

  useEffect(() => {
    // recordings from the actors who play each character
    recReady.current = supabase.rpc('get_recordings').then(async ({ data: rows }) => {
      const list = (rows ?? []) as { line_id: number; path: string }[]
      if (!list.length) return
      const { data: signed } = await supabase.storage.from('voices').createSignedUrls(list.map((r) => r.path), 3600)
      signed?.forEach((s, i) => s.signedUrl && recUrls.current.set(list[i].line_id, s.signedUrl))
    })
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [micState, setMicState] = useState('')
  const [diag, setDiag] = useState('')
  const typedMode = useRef(false)
  const [typedOn, setTypedOn] = useState(false)
  const useTyped = (v: boolean) => { typedMode.current = v; setTypedOn(v) }
  const log = (e: string) => setDiag((d) => (d + ' ' + e).trim().slice(-160))
  const [ready, setReady] = useState(false)
  const [prog, setProg] = useState({ done: 0, total: 0 })

  useEffect(() => {
    // download every line of the scene that is not mine before the game unlocks
    let cancelled = false
    const todo = lines.filter((l) => l.character_id !== me.id)
    let i = 0
    let done = 0
    setReady(false)
    setProg({ done: 0, total: todo.length })
    const worker = async () => {
      while (i < todo.length && !cancelled) {
        const l = todo[i++]
        await prepare(l)
        done++
        if (!cancelled) setProg({ done, total: todo.length })
      }
    }
    Promise.all([worker(), worker(), worker()]).then(() => { if (!cancelled) setReady(true) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, me.id])

  function stop() {
    run.current++
    audioRef.current?.pause()
    speechSynthesis?.cancel()
    try { recRef.current?.abort() } catch { /* ignore */ }
    typedResolve.current?.('')
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }

  function fetchTts(l: Line): Promise<string | null> {
    if (ttsOff.current) return Promise.resolve(null)
    let p = ttsCache.current.get(l.id)
    if (!p) {
      p = supabase.functions.invoke('tts', { body: { line_id: l.id } }).then(({ data: d, error }) => {
        if (error || !d?.url) {
          if (d?.error === 'no_key' || error) ttsOff.current = true
          return null
        }
        return d.url as string
      }).catch(() => null)
      ttsCache.current.set(l.id, p)
    }
    return p
  }

  async function playLine(l: Line, id: number) {
    const src = await prepare(l)
    if (run.current !== id) return
    if (src && (await playUrl(src.url, audioRef))) { setSources(src.kind); return }
    if (run.current !== id) return
    setSources('browser voice')
    await browserSpeak(l.line, l.character_id)
  }

  function listenOnce(): Promise<{ text: string; blob: Blob | null }> {
    return new Promise((resolve) => {
      let blob: Blob | null = null
      let mr: MediaRecorder | null = null
      const chunks: BlobPart[] = []
      let mrStarted = false
      const startMR = () => {
        if (mrStarted) return
        mrStarted = true
        if (stream.current && 'MediaRecorder' in window) {
          try {
            mr = new MediaRecorder(stream.current)
            mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
            mr.start()
          } catch { mr = null }
        }
      }
      const finish = (text: string) => {
        stopListening.current = null
        if (mr && mr.state !== 'inactive') {
          mr.onstop = () => { blob = new Blob(chunks, { type: mr!.mimeType || 'audio/webm' }); resolve({ text, blob }) }
          mr.stop()
        } else resolve({ text, blob })
      }
      if (!SR || typedMode.current) {
        startMR()
        typedResolve.current = (t) => { typedResolve.current = null; finish(t) }
        return
      }
      const r = new SR()
      recRef.current = r
      r.lang = 'en-US'
      r.interimResults = true
      r.continuous = true
      let last = ''
      let done = false
      let manual = false
      const t0 = Date.now()
      let silence: ReturnType<typeof setTimeout> | undefined
      const end = () => { if (!done) { done = true; clearTimeout(timer); clearTimeout(silence); finish(last) } }
      const timer = setTimeout(() => { manual = true; try { r.stop() } catch { end() } }, 30000)
      r.onstart = () => log('start')
      r.onsoundstart = () => log('sound')
      r.onnomatch = () => log('nomatch')
      r.onaudiostart = () => { log('audio'); setMicState('mic on'); setTimeout(startMR, 400) }
      r.onspeechstart = () => setMicState('hearing you…')
      r.onresult = (e: any) => {
        last = Array.from(e.results).map((x: any) => x[0].transcript).join(' ')
        setSaid(last)
        clearTimeout(silence)
        silence = setTimeout(() => { manual = true; try { r.stop() } catch { end() } }, 2200)
      }
      r.onerror = (e: any) => {
        const code = e?.error as string
        log('err:' + code)
        if (code === 'no-speech' || code === 'aborted') return
        setRecError(code === 'not-allowed' || code === 'service-not-allowed'
          ? 'The browser blocked the microphone. Click the lock icon in the address bar, allow the microphone, and try again.'
          : code === 'audio-capture' ? 'No microphone was found.'
          : code === 'network' ? 'Voice recognition needs internet. Check your connection.'
          : `Voice recognition error: ${code}`)
        if (code === 'audio-capture' || code === 'not-allowed' || code === 'service-not-allowed') useTyped(true)
        manual = true
        end()
      }
      stopListening.current = () => { manual = true; try { r.stop() } catch { end() } }
      r.onend = () => {
        log('end')
        if (done) return
        if (!manual && !last && Date.now() - t0 < 25000) {
          setTimeout(() => { try { r.start() } catch { end() } }, 150)
        } else end()
      }
      setRecError('')
      setDiag('')
      setMicState('starting mic…')
      setTimeout(() => { try { r.start() } catch { end() } }, 350)
    })
  }

  async function saveRecording(l: Line, blob: Blob | null) {
    if (!blob || blob.size < 1000) return
    const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'
    const path = `rec/${data.profile.id}/${l.id}-${Date.now()}.${ext}`
    const up = await supabase.storage.from('voices').upload(path, blob, { contentType: blob.type || 'audio/webm' })
    if (!up.error) await supabase.rpc('save_recording', { p_line: l.id, p_path: path })
  }

  async function myTurn(l: Line, id: number) {
    let tries = 0
    skip.current = false
    setPeek(false)
    setHits(null)
    setMsg('')
    while (run.current === id) {
      setSaid('')
      setPhase('listening')
      await micReady.current
      const { text, blob } = await listenOnce()
      if (run.current !== id) return
      if (skip.current) return
      const res = compare(l.line, text)
      setHits(res.hit)
      if (res.score >= PASS) {
        setMsg(`Perfect, ${me.name}! 🎉`)
        setPassed((s) => new Set(s).add(l.id))
        supabase.rpc('pass_line', { p_line: l.id }).then(() => {}, () => {})
        saveRecording(l, blob)
        await new Promise((r) => setTimeout(r, 900))
        return
      }
      tries++
      setPhase('retry')
      setMsg(text.trim() ? 'Almost! Here is the correction — the missed words are in red.' : (recErrRef.current || "I didn't hear you. Here is your line:"))
      await playLine(l, id)
      await new Promise((r) => setTimeout(r, 400))
      if (tries >= 3) setMsg('Take your time — say it again, or skip this one.')
    }
  }

  async function start(from = 0) {
    stop()
    const id = ++run.current
    // unlock audio playback inside the click, then ask for the microphone without making the first line wait
    if (!audioRef.current) audioRef.current = new Audio()
    audioRef.current.src = SILENCE
    audioRef.current.play().catch(() => { /* ignore */ })
    if (!NO_RECORDING && !stream.current && navigator.mediaDevices?.getUserMedia) {
      micReady.current = navigator.mediaDevices.getUserMedia({ audio: true }).then((st) => { stream.current = st }).catch(() => { /* recognition may still work */ })
    }
    setPassed(new Set())
    for (let i = from; i < lines.length; i++) {
      if (run.current !== id) return
      setIdx(i)
      setHits(null)
      setMsg('')
      const l = lines[i]
      for (const nx of lines.slice(i + 1, i + 4)) if (nx.character_id !== me.id) prepare(nx)
      if (l.character_id === me.id) await myTurn(l, id)
      else { setPhase('playing'); await playLine(l, id) }
    }
    if (run.current === id) { setPhase('done'); setMsg(`Scene complete, ${me.name}! 👏`) }
  }

  const cur = lines[idx]
  const charOf = (id: string) => data.characters.find((c) => c.id === id)
  const active = phase !== 'idle' && phase !== 'done'
  const mine = (l: Line) => l.character_id === me.id

  return (
    <div className="stage">
      <div className="chips">
        {scenes.map((s) => (
          <button key={s} className={'chip-btn' + (s === scene ? ' active' : '')} onClick={() => { stop(); setPhase('idle'); setIdx(0); setScene(s) }}>
            Scene {s}
          </button>
        ))}
      </div>

      {phase === 'idle' && (
        <div className="card center">
          <p>Scene {scene}: <b>{lines[0]?.scene_title}</b></p>
          <p className="muted">
            I'll read the other characters' lines out loud. When it's your turn, say your line — I'll listen and check it.
            If you miss something I'll show you the correction and you try again.
          </p>
          {!SR && <p className="tiny">Voice recognition isn't supported in this browser (try Chrome or Safari) — you can type your lines instead.</p>}
          {ready ? (
            <button className="btn btn-primary btn-big" onClick={() => start(0)}>▶ Start rehearsal</button>
          ) : (
            <div className="wl" role="status">
              <div className="wl-watch">🕰️</div>
              <div className="wl-title">Tumbling down the rabbit hole…</div>
              <div className="wl-bottle">🧪</div>
              <div className="wl-bar"><i style={{ width: `${prog.total ? (prog.done / prog.total) * 100 : 8}%` }} /></div>
              <div className="tiny">Gathering the voices of Wonderland… {prog.done}/{prog.total}</div>
            </div>
          )}
        </div>
      )}

      {phase !== 'idle' && (
        <div className="card log">
          {lines.slice(0, idx + 1).map((l, i) => {
            const c = charOf(l.character_id)
            const isCur = i === idx
            const hide = mine(l) && !passed.has(l.id) && !peek && !(isCur && phase === 'retry')
            return (
              <div key={l.id} className={'bubble' + (mine(l) ? ' me' : '') + (isCur ? ' now' : '')}>
                <Avatar c={c} size={36} />
                <div>
                  <strong>{c?.name}</strong>
                  {hide ? (
                    <p className="hidden-line">🙈 your line…</p>
                  ) : isCur && mine(l) && hits ? (
                    <p>
                      {tokens(l.line).map((t, k) => (
                        <span key={k} className={t.key && !hits[k] ? 'miss' : ''}>{t.text} </span>
                      ))}
                    </p>
                  ) : isCur && mine(l) && phase === 'listening' && peek ? (
                    <p>
                      {(() => {
                        const live = compare(l.line, said).hit
                        return tokens(l.line).map((t, k) => (
                          <span key={k} className={live[k] ? 'sung' : 'unsung'}>{t.text} </span>
                        ))
                      })()}
                    </p>
                  ) : (
                    <p>{l.line}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {active && cur && (
        <div className="card center">
          {phase === 'playing' && <p>🔊 {charOf(cur.character_id)?.name} is speaking… <span className="tiny">({sources})</span></p>}
          {(phase === 'listening' || phase === 'retry') && mine(cur) && (
            <>
              <p className="turn">🎤 Your turn, {me.name}!</p>
              {msg && <p className={hits && phase === 'retry' ? 'alert' : 'muted'}>{msg}</p>}
              {phase === 'retry' && diag && <p className="tiny">debug: {diag}</p>}
              {phase === 'listening' && (SR && !typedOn ? (
                <>
                  <p className="heard">{said || 'Listening…'}</p>
                  {recError && <p className="alert">{recError}</p>}
                  {!recError && !said && micState && <p className="tiny">🎙️ {micState}</p>}
                  {diag && <p className="tiny">debug: {diag}</p>}
                  <div className="row wrap">
                    <button className="btn btn-primary" onClick={() => stopListening.current?.()}>✔ I'm done</button>
                    <button className="btn btn-ghost" onClick={() => setPeek((p) => !p)}>👀 {peek ? 'Hide' : 'Peek'}</button>
                  </div>
                </>
              ) : (
                <>
                {typedOn && <p className="tiny">Microphone unavailable, so type your line. <button type="button" className="btn btn-ghost small" onClick={() => { useTyped(false); typedResolve.current?.('') }}>Try the microphone again</button></p>}
                <form className="row" onSubmit={(e) => { e.preventDefault(); typedResolve.current?.(typed); setTyped('') }}>
                  <input className="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your line…" />
                  <button className="btn btn-primary small">Check</button>
                </form>
                </>
              ))}
              <button className="btn btn-ghost small" onClick={() => { skip.current = true; stopListening.current?.(); typedResolve.current?.('') }}>Skip this line</button>
            </>
          )}
        </div>
      )}

      {phase === 'done' && (
        <div className="card center">
          <p className="turn">{msg}</p>
          <div className="row wrap">
            <button className="btn btn-primary" onClick={() => start(0)}>↻ Again</button>
            {scenes.indexOf(scene) < scenes.length - 1 && (
              <button className="btn btn-mint" onClick={() => { setPhase('idle'); setIdx(0); setScene(scenes[scenes.indexOf(scene) + 1]) }}>Next scene ➜</button>
            )}
          </div>
        </div>
      )}

      {active && <button className="btn btn-ghost" onClick={() => { stop(); setPhase('idle') }}>■ Stop</button>}
    </div>
  )
}
