import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'
import type { AdminRow, Character } from '../types'
import { Avatar } from './Avatar'
import { AdminLines } from './AdminLines'
import { AdminCast } from './AdminCast'
import { AdminSettings } from './AdminSettings'

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'

export function Admin({ characters }: { characters: Character[] }) {
  const [rows, setRows] = useState<AdminRow[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [view, setView] = useState<'users' | 'cast' | 'lines' | 'settings'>('users')

  const load = () => {
    setError('')
    supabase.rpc('admin_overview').then(({ data, error }) => {
      if (error) setError("Couldn't load the admin data.")
      else setRows(data as AdminRow[])
    })
  }
  useEffect(load, [])

  const stats = useMemo(() => {
    const r = rows ?? []
    const day = Date.now() - 24 * 3600 * 1000
    return {
      total: r.length,
      playing: r.filter((x) => x.answered_count > 0).length,
      today: r.filter((x) => x.last_sign_in_at && new Date(x.last_sign_in_at).getTime() > day).length,
      answers: r.reduce((a, x) => a + x.answered_count, 0),
    }
  }, [rows])

  const shown = (rows ?? []).filter((x) =>
    (x.email + ' ' + (x.full_name ?? '')).toLowerCase().includes(q.toLowerCase()),
  )

  return (
    <section className="screen">
      <h2 className="title">Admin 🛠️</h2>
      <div className="chips">
        <button className={'chip-btn' + (view === 'users' ? ' active' : '')} onClick={() => setView('users')}>👥 Users</button>
        <button className={'chip-btn' + (view === 'cast' ? ' active' : '')} onClick={() => setView('cast')}>🎭 Cast</button>
        <button className={'chip-btn' + (view === 'lines' ? ' active' : '')} onClick={() => setView('lines')}>🎧 Lines audio</button>
        <button className={'chip-btn' + (view === 'settings' ? ' active' : '')} onClick={() => setView('settings')}>⚙️ Settings</button>
      </div>
      {view === 'cast' && <AdminCast characters={characters} />}
      {view === 'lines' && <AdminLines characters={characters} />}
      {view === 'settings' && <AdminSettings />}
      {view === 'users' && <>
      {error && <p className="alert">{error}</p>}
      <div className="stats">
        <div className="stat"><b>{stats.total}</b><span>users</span></div>
        <div className="stat"><b>{stats.playing}</b><span>played</span></div>
        <div className="stat"><b>{stats.today}</b><span>active 24h</span></div>
        <div className="stat"><b>{stats.answers}</b><span>answers</span></div>
      </div>
      <div className="row">
        <input className="search" placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-ghost small" onClick={load}>Refresh</button>
      </div>
      <div className="card">
        {shown.map((u) => {
          const c = characters.find((x) => x.id === u.character_id)
          const acc = u.answered_count ? Math.round((u.correct_count / u.answered_count) * 100) : 0
          return (
            <div key={u.email} className="admin-row">
              <Avatar c={c} size={44} />
              <div className="grow">
                <strong>{u.full_name || u.email.split('@')[0]}</strong>
                <div className="tiny">{u.email}</div>
                <div className="tiny">
                  {c ? c.name : 'No character yet'} · last seen {fmt(u.last_sign_in_at)} · joined {fmt(u.created_at)}
                </div>
                <div className="tiny">
                  {u.answered_count} answered · {acc}% correct · best streak {u.best_streak} · {u.days_played} day(s) · 🧩 {u.badges}/9
                </div>
              </div>
              <b>{u.points} pts</b>
            </div>
          )
        })}
        {rows && shown.length === 0 && <p className="muted center">No users found.</p>}
      </div>
      </>}
    </section>
  )
}
