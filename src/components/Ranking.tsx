import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import type { Character, LeaderRow } from '../types'
import { Avatar } from './Avatar'

const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : String(r))

export function Ranking({ characters, refreshKey }: { characters: Character[]; refreshKey: number }) {
  const [rows, setRows] = useState<LeaderRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.rpc('get_leaderboard').then(({ data, error }) => {
      if (error) setError("Couldn't load the leaderboard.")
      else setRows(data as LeaderRow[])
    })
  }, [refreshKey])

  return (
    <section className="screen">
      <h2 className="title">Leaderboard 🏆</h2>
      {error && <p className="alert">{error}</p>}
      {rows && rows.length === 0 && <p className="muted center">No cast yet. Add the actors in Admin → Cast.</p>}
      <p className="muted center tiny">Like the Olympics: the total is the sum of every game. 🎯 Quiz · 📜 Script (10 per line) · 🏃 Run best</p>
      <div className="card rank-table">
        <div className="rank-row rank-head">
          <span className="rank">#</span>
          <span style={{ width: 40 }} />
          <div className="grow">Actor</div>
          <span className="pts" title="Practice quiz">🎯</span>
          <span className="pts" title="Script rehearsal: 10 per line">📜</span>
          <span className="pts" title="Wonderland Run best score">🏃</span>
          <b className="pts total">Total</b>
        </div>
        {rows?.map((r) => {
          const c = characters.find((x) => x.id === r.character_id)
          return (
            <div key={r.rank} className={'rank-row' + (r.is_me ? ' me' : '')}>
              <span className="rank">{medal(Number(r.rank))}</span>
              <Avatar c={c} size={40} />
              <div className="grow">
                <strong>{r.first_name}</strong>
                <div className="tiny">{c?.name} · 🧩 {r.badges}/9</div>
              </div>
              <span className="pts">{r.quiz}</span>
              <span className="pts">{r.script}</span>
              <span className="pts">{r.run}</span>
              <b className="pts total">{r.total}</b>
            </div>
          )
        })}
      </div>
    </section>
  )
}
