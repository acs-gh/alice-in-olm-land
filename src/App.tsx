import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { GameData } from './types'
import { Login } from './components/Login'
import { CharacterPicker } from './components/CharacterPicker'
import { Quiz } from './components/Quiz'
import { Characters } from './components/Characters'
import { Script } from './components/Script'
import { Ranking } from './components/Ranking'
import { Puzzle } from './components/Puzzle'
import { Avatar } from './components/Avatar'
import { Admin } from './components/Admin'
import { Run } from './components/Run'
import { Intro } from './components/Intro'
import { Home } from './components/Home'
import { aka } from './lib/names'

type Tab = 'home' | 'quiz' | 'chars' | 'script' | 'run' | 'rank' | 'badges' | 'admin'
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '🏠', label: 'Home' },
  { id: 'quiz', icon: '🎯', label: 'Practice' },
  { id: 'chars', icon: '🎭', label: 'Characters' },
  { id: 'script', icon: '📜', label: 'Script' },
  { id: 'run', icon: '🏃', label: 'Run' },
  { id: 'rank', icon: '🏆', label: 'Ranking' },
  { id: 'badges', icon: '🧩', label: 'Poster' },
]

async function loadGame(userId: string): Promise<GameData | null> {
  await supabase.rpc('apply_cast') // links the character and actor name chosen by the admin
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
  return params.get('error_description') || params.get('error') ? 'Please sign in with your @olmrio.com school account.' : ''
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [notice, setNotice] = useState(urlError)
  const [data, setData] = useState<GameData | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [goScene, setGoScene] = useState<number | undefined>()
  const [changing, setChanging] = useState(false)
  const [rk, setRk] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)
  const [intro, setIntro] = useState(false)
  const [introChecked, setIntroChecked] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  // Access is enforced on the server (only @olmrio.com accounts and admins can exist).
  useEffect(() => {
    if (!session) { setIsAdmin(false); return }
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true))
  }, [session])

  const reload = useCallback(async () => {
    if (!session) return
    const g = await loadGame(session.user.id)
    setFailed(!g)
    setData(g)
    setRk((k) => k + 1)
  }, [session])

  useEffect(() => {
    if (session) reload()
    else setData(null)
  }, [session, reload])

  const meId = data?.profile.character_id ?? ''
  useEffect(() => {
    document.documentElement.dataset.char = meId
    return () => { delete document.documentElement.dataset.char }
  }, [meId])

  // first login: show the welcome video once the character is known
  useEffect(() => {
    if (data && meId && !introChecked) {
      setIntroChecked(true)
      if (!data.profile.seen_intro) setIntro(true)
    }
  }, [data, meId, introChecked])

  if (session === undefined) return <p className="loading">Loading… 🎩</p>
  if (!session) return <Login notice={notice} />
  if (failed) {
    return (
      <main className="screen center">
        <p className="alert">Couldn't load your data. Please reload the page.</p>
        <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </main>
    )
  }
  if (!data) return <p className="loading">Loading… 🎩</p>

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
      {intro && <Intro title={`Welcome, ${me.name}${aka(data.profile)}!`} onClose={() => { setIntro(false); reload() }} />}
      <header className="topbar">
        <h1 className="logo small">Alice in <span>OLM</span> Land</h1>
        <div className="top-right">
          <span className="chip">⭐ {data.profile.points}</span>
          <button className="btn btn-ghost small" onClick={() => setIntro(true)} title="Watch the welcome video">🎬</button>
          <div className="who">
            <b>{me.name}</b>
            {data.profile.actor_name && <small>{aka(data.profile).trim()}</small>}
          </div>
          <button
            className="me-btn"
            onClick={() => !data.profile.actor_name && setChanging(true)}
            title={data.profile.actor_name ? me.name : 'Change character'}
          >
            <Avatar c={me} size={36} />
          </button>
          <button className="btn btn-ghost small" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>

      <nav className="tabbar">
        {(isAdmin ? [...TABS, { id: 'admin' as Tab, icon: '🛠️', label: 'Admin' }] : TABS).map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' active' : '')} onClick={() => { setGoScene(undefined); setTab(t.id) }}>
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className="content">
        {tab === 'home' && (
          <Home
            data={data}
            me={me}
            refreshKey={rk}
            onChange={reload}
            onGo={(t, scene) => { setGoScene(scene); setTab(t) }}
          />
        )}
        {tab === 'quiz' && <Quiz data={data} me={me} onChange={reload} />}
        {tab === 'chars' && <Characters data={data} meId={me.id} />}
        {tab === 'script' && <Script data={data} meId={me.id} startScene={goScene} />}
        {tab === 'run' && <Run />}
        {tab === 'rank' && <Ranking characters={data.characters} refreshKey={rk} />}
        {tab === 'admin' && isAdmin && <Admin characters={data.characters} />}
        {tab === 'badges' && <Puzzle badges={data.badges} earned={data.myBadgeIds} name={me.name} />}
      </div>

    </div>
  )
}
