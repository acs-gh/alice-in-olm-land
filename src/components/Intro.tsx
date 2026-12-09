import { useState } from 'react'
import { supabase } from '../supabase'

export function Intro({ title, onClose }: { title: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const base = import.meta.env.BASE_URL

  async function done() {
    setBusy(true)
    await supabase.rpc('mark_intro_seen')
    onClose()
  }

  return (
    <div className="intro-overlay" role="dialog" aria-label="Welcome video">
      <div className="intro-box">
        <h2 className="title">{title}</h2>
        <video src={`${base}intro.mp4`} poster={`${base}intro-poster.jpg`} controls playsInline preload="auto" onEnded={done} />
        <p className="tiny">A 75-second tour of the site. You can watch it again any time with the 🎬 button.</p>
        <div className="row wrap">
          <button className="btn btn-primary btn-big" onClick={done} disabled={busy}>Let's go! 🎩</button>
        </div>
      </div>
    </div>
  )
}
