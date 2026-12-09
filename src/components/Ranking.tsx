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
      if (error) setError('Não consegui carregar o ranking.')
      else setRows(data as LeaderRow[])
    })
  }, [refreshKey])

  return (
    <section className="screen">
      <h2 className="title">Ranking 🏆</h2>
      {error && <p className="alert">{error}</p>}
      {rows && rows.length === 0 && <p className="muted center">Ninguém pontuou ainda. Seja o primeiro!</p>}
      <div className="card">
        {rows?.map((r) => {
          const c = characters.find((x) => x.id === r.character_id)
          return (
            <div key={r.rank} className={'rank-row' + (r.is_me ? ' me' : '')}>
              <span className="rank">{medal(Number(r.rank))}</span>
              <Avatar c={c} size={44} />
              <div className="grow">
                <strong>{r.first_name}</strong>
                <div className="tiny">{c?.name}</div>
              </div>
              <span className="tiny">🧩 {r.badges}/9</span>
              <b>{r.points} pts</b>
            </div>
          )
        })}
      </div>
    </section>
  )
}
