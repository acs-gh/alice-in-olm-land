import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'
import type { Character, GameData, LeaderRow } from '../types'
import { Avatar } from './Avatar'
import { aka } from '../lib/names'

type Daily = { scene: number; target: number; done: number; claimed: boolean; bonus: number }
type HomeInfo = { show_date: string | null; passed: number[]; run_best: number; daily: Daily | null }
export type GoTarget = 'quiz' | 'script' | 'run' | 'rank' | 'badges'

const TIPS = [
  'Say your line out loud, even if no one is listening. Your mouth needs to learn it too!',
  'Learn the line before yours. The cue is half the memory.',
  'Short and often beats long and rare. Five minutes a day works wonders.',
  'Do not just read it. Imagine where you are standing and what you want in the scene.',
  'Stuck on a line? Say its first word, then let the rest tumble out.',
  'Try your lines while walking. Moving helps the words stick.',
  'Whisper it, shout it, sing it. Silly practice makes confident actors.',
  'Listen to your scene partners. Good acting is good listening.',
  'Sleep on it! Lines you practise before bed are easier to remember tomorrow.',
  'Mistakes are welcome in rehearsal. They are how the words get stronger.',
  'Explain your scene to a friend in your own words, then say the real lines.',
  'Finish a scene, then take a bow. You earned it!',
]

function dayNumber(d = new Date()) {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000)
}

function daysUntil(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / 86400000)
}

const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`)

export function Home({ data, me, refreshKey, onGo, onChange }: {
  data: GameData
  me: Character
  refreshKey: number
  onGo: (t: GoTarget, scene?: number) => void
  onChange: () => void
}) {
  const [info, setInfo] = useState<HomeInfo | null>(null)
  const [rows, setRows] = useState<LeaderRow[] | null>(null)
  const [claimed, setClaimed] = useState(false)

  const loadInfo = () => supabase.rpc('get_home').then(({ data: d }) => d && setInfo(d as HomeInfo))
  useEffect(() => { loadInfo() }, [refreshKey])
  useEffect(() => {
    supabase.rpc('get_leaderboard').then(({ data: d }) => d && setRows(d as LeaderRow[]))
  }, [refreshKey])

  const passed = useMemo(() => new Set(info?.passed ?? []), [info])
  const scenes = useMemo(() => {
    const nums = Array.from(new Set(data.lines.map((l) => l.scene))).sort((a, b) => a - b)
    return nums.map((s) => {
      const all = data.lines.filter((l) => l.scene === s)
      const mine = all.filter((l) => l.character_id === me.id)
      const ok = mine.filter((l) => passed.has(l.id)).length
      return { scene: s, title: all[0].scene_title, total: mine.length, ok }
    }).filter((s) => s.total > 0)
  }, [data.lines, me.id, passed])

  const next = scenes.find((s) => s.ok < s.total)
  const totalMine = scenes.reduce((a, s) => a + s.total, 0)
  const totalOk = scenes.reduce((a, s) => a + s.ok, 0)

  const tip = TIPS[dayNumber() % TIPS.length]
  const daily = info?.daily ?? null
  const dailyReady = !!daily && !daily.claimed && daily.done >= daily.target
  const left = info?.show_date ? daysUntil(info.show_date) : null

  const claim = async () => {
    const { data: r } = await supabase.rpc('claim_daily')
    if (r && (r as { awarded: boolean }).awarded) { setClaimed(true); onChange() }
    loadInfo()
  }

  const top = (rows ?? []).slice(0, 3)
  const mine = rows?.find((r) => r.is_me)
  const earned = data.myBadgeIds.length
  const nextBadge = [...data.badges].sort((a, b) => a.piece - b.piece).find((b) => !data.myBadgeIds.includes(b.id))
  const first = (data.profile.actor_name || data.profile.full_name || '').trim().split(' ')[0]

  return (
    <section className="screen home">
      <div className="card home-hero">
        <Avatar c={me} size={84} />
        <div>
          <h2 className="home-hi">Hello, {first || me.name}!</h2>
          <p className="muted">You are <b>{me.name}</b>{aka(data.profile)}</p>
        </div>
      </div>

      <div className="cat card">
        <span className="cat-face">😺</span>
        <p><b>Cheshire Cat says:</b> “{tip}”</p>
      </div>

      {left !== null && left >= 0 && (
        <div className="card countdown">
          {left === 0 ? <><b>🎭 Showtime is today!</b><span>Break a leg!</span></> : <><b className="big">{left}</b><span>{left === 1 ? 'day' : 'days'} until the show 🎭</span></>}
        </div>
      )}

      <div className="card go-card">
        {next ? (
          <>
            <div className="tiny">Pick up where you left off</div>
            <h3>Scene {next.scene}: {next.title}</h3>
            <p className="muted">{next.total - next.ok} of your {next.total} {next.total === 1 ? 'line' : 'lines'} left to pass</p>
            <button className="btn btn-primary btn-big" onClick={() => onGo('script', next.scene)}>🎤 Continue rehearsing</button>
          </>
        ) : scenes.length > 0 ? (
          <>
            <h3>🎉 You passed all your lines!</h3>
            <p className="muted">Keep them fresh: replay any scene or try the quiz.</p>
            <button className="btn btn-primary btn-big" onClick={() => onGo('script', scenes[0].scene)}>🎤 Rehearse again</button>
          </>
        ) : (
          <>
            <h3>Ready to rehearse?</h3>
            <button className="btn btn-primary btn-big" onClick={() => onGo('script')}>🎤 Open the script</button>
          </>
        )}
      </div>

      {daily && (
        <div className={'card daily' + (daily.claimed ? ' done' : '')}>
          <div className="tiny">🌟 Challenge of the day</div>
          <h4>Pass {daily.target} {daily.target === 1 ? 'line' : 'lines'} of Scene {daily.scene}</h4>
          <div className="bar"><i style={{ width: `${Math.min(100, (daily.done / daily.target) * 100)}%` }} /></div>
          <div className="row-between">
            <span className="tiny">{Math.min(daily.done, daily.target)}/{daily.target} · bonus +{daily.bonus} ⭐</span>
            {daily.claimed || claimed ? <b>✅ Bonus collected!</b>
              : dailyReady ? <button className="btn btn-mint small" onClick={claim}>Collect bonus</button>
              : <button className="btn btn-ghost small" onClick={() => onGo('script', daily.scene)}>Go</button>}
          </div>
        </div>
      )}

      {scenes.length > 0 && (
        <div className="card">
          <h4>My lines, scene by scene</h4>
          <p className="tiny">{totalOk} of {totalMine} lines passed</p>
          {scenes.map((s) => (
            <button key={s.scene} className="scene-row" onClick={() => onGo('script', s.scene)}>
              <span>Scene {s.scene}: {s.title}</span>
              <span className="bar"><i style={{ width: `${(s.ok / s.total) * 100}%` }} /></span>
              <b>{s.ok}/{s.total}</b>
            </button>
          ))}
        </div>
      )}

      <div className="card">
        <div className="row-between"><h4>Leaderboard 🏆</h4><button className="btn btn-ghost small" onClick={() => onGo('rank')}>See all</button></div>
        {mine && <p className="muted">You are <b>{medal(Number(mine.rank))}</b> with <b>{mine.total}</b> points</p>}
        {top.map((r) => (
          <div key={r.rank} className={'mini-rank' + (r.is_me ? ' me' : '')}>
            <span>{medal(Number(r.rank))}</span>
            <Avatar c={data.characters.find((c) => c.id === r.character_id)} size={30} />
            <span className="grow">{r.first_name}</span>
            <b>{r.total}</b>
          </div>
        ))}
        {mine && mine.rank > 3 && (
          <div className="mini-rank me"><span>#{mine.rank}</span><Avatar c={me} size={30} /><span className="grow">{mine.first_name}</span><b>{mine.total}</b></div>
        )}
      </div>

      <div className="card poster-card">
        <div className="row-between"><h4>Poster puzzle 🧩</h4><button className="btn btn-ghost small" onClick={() => onGo('badges')}>Open</button></div>
        <div className="dots">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i < earned ? 'on' : ''} />)}</div>
        <p className="tiny">{earned === 9 ? 'Poster complete! 🎉' : earned + '/9 pieces' + (nextBadge ? ` · next: ${nextBadge.name}, ${nextBadge.description}` : '')}</p>
      </div>

      <div className="games">
        <button className="card game" onClick={() => onGo('quiz')}><span>🎯</span><b>Practice</b><small>{data.profile.points} pts</small></button>
        <button className="card game" onClick={() => onGo('script')}><span>📜</span><b>Script</b><small>{(info?.passed.length ?? 0) * 10} pts</small></button>
        <button className="card game" onClick={() => onGo('run')}><span>🏃</span><b>Run</b><small>best {info?.run_best ?? 0}</small></button>
      </div>
    </section>
  )
}
