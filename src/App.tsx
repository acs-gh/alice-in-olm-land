import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSchoolEmail, supabase } from './supabase'
import type { GameData } from './types'
import { Login } from './components/Login'
import { CharacterPicker } from './components/CharacterPicker'
import { Quiz } from './components/Quiz'
import { Characters } from './components/Characters'
import { Script } from './components/Script'
import { Ranking } from './components/Ranking'
import { Puzzle } from './components/Puzzle'
import { Avatar } from './components/Avatar'

type Tab = 'quiz' | 'chars' | 'script' | 'rank' | 'badges'
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'quiz', icon: '🎯', label: 'Treinar' },
  { id: 'chars', icon: '🎭', label: 'Personagens' },
  { id: 'script', icon: '📜', label: 'Roteiro' },
  { id: 'rank', icon: '🏆', label: 'Ranking' },
  { id: 'badges', icon: '🧩', label: 'Pôster' },
]

async function loadGame(userId: string): Promise<GameData | null> {
  const [c, l, b, p, ub] = await Promise.all([
    supabase.from('characters').select('*').order('sort'),
    supabase.from('script_lines').select('*').order('id'),
    supabase.from('badges').select('*').order('piece'),
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_badges').select('badge_id'),
  ])
  if (c.error || l.error || b.error || p.error || ub.error || !p.data) return null
  return {
    characters: c.data,
    lines: l.data,
    badges: b.data,
    profile: p.data,
    myBadgeIds: (ub.data ?? []).map((x: { badge_id: string }) => x.badge_id),
  }
}

function urlError(): string {
  const raw = window.location.hash.slice(1) + '&' + window.location.search.slice(1)
  const params = new URLSearchParams(raw)
  return params.get('error_description') || params.get('error') ? 'Use o e-mail @olmrio.com da escola para entrar.' : ''
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [notice, setNotice] = useState(urlError)
  const [data, setData] = useState<GameData | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('quiz')
  const [changing, setChanging] = useState(false)
  const [rk, setRk] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session && !isSchoolEmail(session.user.email)) {
      setNotice('Use o e-mail @olmrio.com da escola para entrar.')
      supabase.auth.signOut()
    }
  }, [session])

  const reload = useCallback(async () => {
    if (!session) return
    const g = await loadGame(session.user.id)
    setFailed(!g)
    setData(g)
    setRk((k) => k + 1)
  }, [session])

  useEffect(() => {
    if (session && isSchoolEmail(session.user.email)) reload()
    else setData(null)
  }, [session, reload])

  if (session === undefined) return <p className="loading">Carregando… 🎩</p>
  if (!session || !isSchoolEmail(session.user.email)) return <Login notice={notice} />
  if (failed) {
    return (
      <main className="screen center">
        <p className="alert">Não consegui carregar seus dados. Tente recarregar a página.</p>
        <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Sair</button>
      </main>
    )
  }
  if (!data) return <p className="loading">Carregando… 🎩</p>

  const me = data.characters.find((c) => c.id === data.profile.character_id)
  if (!me || changing) {
    return (
      <CharacterPicker
        characters={data.characters}
        current={me?.id}
        onDone={() => { setChanging(false); reload() }}
        onCancel={me ? () => setChanging(false) : undefined}
      />
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="logo small">Alice in <span>OLM</span> Land</h1>
        <div className="top-right">
          <span className="chip">⭐ {data.profile.points}</span>
          <button className="me-btn" onClick={() => setChanging(true)} title="Trocar de personagem">
            <Avatar c={me} size={36} />
          </button>
          <button className="btn btn-ghost small" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </header>

      <div className="content">
        {tab === 'quiz' && <Quiz data={data} me={me} onChange={reload} />}
        {tab === 'chars' && <Characters data={data} meId={me.id} />}
        {tab === 'script' && <Script data={data} meId={me.id} />}
        {tab === 'rank' && <Ranking characters={data.characters} refreshKey={rk} />}
        {tab === 'badges' && <Puzzle badges={data.badges} earned={data.myBadgeIds} name={me.name} />}
      </div>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' active' : '')} onClick={() => setTab(t.id)}>
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
