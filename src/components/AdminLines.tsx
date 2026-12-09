import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase'
import type { AdminLine, Character } from '../types'
import { Avatar } from './Avatar'

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''

type Src = 'actor' | 'ai' | 'browser'

export function AdminLines({ characters }: { characters: Character[] }) {
  const [rows, setRows] = useState<AdminLine[] | null>(null)
  const [error, setError] = useState('')
  const [scene, setScene] = useState<number | 'all'>('all')
  const [filter, setFilter] = useState<'all' | 'actor' | 'ai' | 'none'>('all')
  const [playing, setPlaying] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)

  const load = () => {
    setError('')
    supabase.rpc('admin_lines_overview').then(({ data, error }) => {
      if (error) setError("Couldn't load the lines.")
      else setRows(data as AdminLine[])
    })
  }
  useEffect(() => {
    load()
    return () => { audio.current?.pause(); speechSynthesis?.cancel() }
  }, [])

  const scenes = useMemo(() => Array.from(new Set((rows ?? []).map((r) => r.scene))), [rows])
  const sourceOf = (r: AdminLine): Src => (r.rec_path ? 'actor' : r.has_ai ? 'ai' : 'browser')

  const counts = useMemo(() => {
    const r = rows ?? []
    return {
      total: r.length,
      actor: r.filter((x) => x.rec_path).length,
      ai: r.filter((x) => !x.rec_path && x.has_ai).length,
      none: r.filter((x) => !x.rec_path && !x.has_ai).length,
    }
  }, [rows])

  const shown = (rows ?? []).filter((r) => {
    if (scene !== 'all' && r.scene !== scene) return false
    if (filter === 'actor') return !!r.rec_path
    if (filter === 'ai') return !r.rec_path && r.has_ai
    if (filter === 'none') return !r.rec_path && !r.has_ai
    return true
  })

  function stop() {
    audio.current?.pause()
    speechSynthesis?.cancel()
    setPlaying(null)
  }

  function playUrl(url: string, key: string) {
    const a = new Audio(url)
    audio.current = a
    setPlaying(key)
    a.onended = () => setPlaying((p) => (p === key ? null : p))
    a.onerror = () => { setPlaying(null); setNote("Couldn't play this audio.") }
    a.play().catch(() => setPlaying(null))
  }

  async function play(r: AdminLine, which: 'actor' | 'ai' | 'browser') {
    const key = `${r.line_id}:${which}`
    if (playing === key) return stop()
    stop()
    setNote('')
    if (which === 'actor' && r.rec_path) {
      const { data } = await supabase.storage.from('voices').createSignedUrl(r.rec_path, 3600)
      if (data?.signedUrl) return playUrl(data.signedUrl, key)
      return setNote("Couldn't open the recording.")
    }
    if (which === 'ai') {
      const { data, error } = await supabase.functions.invoke('tts', { body: { line_id: r.line_id } })
      if (!error && data?.url) return playUrl(data.url, key)
      return setNote("Couldn't load the AI voice.")
    }
    const u = new SpeechSynthesisUtterance(r.line)
    u.lang = 'en-US'
    u.onend = () => setPlaying(null)
    setPlaying(key)
    speechSynthesis.speak(u)
  }

  const label: Record<Src, string> = { actor: '🎤 Actor recording', ai: '🤖 ElevenLabs', browser: '💬 Not generated yet' }

  return (
    <>
      {error && <p className="alert">{error}</p>}
      <div className="stats">
        <div className="stat"><b>{counts.total}</b><span>lines</span></div>
        <div className="stat"><b>{counts.actor}</b><span>actor audio</span></div>
        <div className="stat"><b>{counts.ai}</b><span>ElevenLabs</span></div>
        <div className="stat"><b>{counts.none}</b><span>no audio</span></div>
      </div>
      <div className="chips">
        <button className={'chip-btn' + (scene === 'all' ? ' active' : '')} onClick={() => setScene('all')}>All scenes</button>
        {scenes.map((s) => (
          <button key={s} className={'chip-btn' + (scene === s ? ' active' : '')} onClick={() => setScene(s)}>Scene {s}</button>
        ))}
      </div>
      <div className="chips">
        {([['all', 'Everything'], ['actor', 'Actor'], ['ai', 'ElevenLabs'], ['none', 'No audio']] as const).map(([k, t]) => (
          <button key={k} className={'chip-btn' + (filter === k ? ' active' : '')} onClick={() => setFilter(k)}>{t}</button>
        ))}
        <button className="btn btn-ghost small" onClick={load}>Refresh</button>
      </div>
      {note && <p className="alert">{note}</p>}
      <div className="card">
        {shown.map((r) => {
          const c = characters.find((x) => x.id === r.character_id)
          const src = sourceOf(r)
          return (
            <div key={r.line_id} className="admin-row line-row">
              <Avatar c={c} size={40} />
              <div className="grow">
                <div className="tiny">#{r.line_id} · Scene {r.scene}: {r.scene_title} · {c?.name ?? r.character_id}</div>
                <div>{r.line}</div>
                <div className="tiny">
                  <span className={'src src-' + src}>{label[src]}</span>
                  {r.rec_path && (
                    <> · {r.rec_name || r.rec_email} · {fmt(r.rec_at)}{r.rec_count > 1 ? ` · ${r.rec_count} takes` : ''}</>
                  )}
                </div>
              </div>
              <div className="line-actions">
                <button className="btn btn-primary small" onClick={() => play(r, src)}>{playing === `${r.line_id}:${src}` ? '⏹' : '▶'}</button>
                {r.rec_path && r.has_ai && (
                  <button className="btn btn-ghost small" title="Hear the ElevenLabs version" onClick={() => play(r, 'ai')}>
                    {playing === `${r.line_id}:ai` ? '⏹' : '🤖'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {rows && shown.length === 0 && <p className="muted center">No lines here.</p>}
      </div>
    </>
  )
}
