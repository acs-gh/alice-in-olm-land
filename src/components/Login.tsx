import { useState } from 'react'
import { supabase, SCHOOL_DOMAIN } from '../supabase'

export function Login({ notice }: { notice?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signIn() {
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setError("Couldn't open Google sign-in. Please try again.")
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <div className="login-emojis" aria-hidden>🐰 🎩 🫖 👑 🐛</div>
        <h1 className="logo">Alice in <span>OLM</span> Land</h1>
        <p className="muted">Memorize your lines, have fun and complete the musical poster!</p>
        <button className="btn btn-primary btn-big" onClick={signIn} disabled={busy}>
          {busy ? 'Opening Google…' : 'Sign in with your school Google account'}
        </button>
        <p className="tiny">Only @{SCHOOL_DOMAIN} accounts can sign in.</p>
        {(notice || error) && <p className="alert">{notice || error}</p>}
      </div>
    </main>
  )
}
