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
        queryParams: { hd: SCHOOL_DOMAIN, prompt: 'select_account' },
      },
    })
    if (error) {
      setError('Não consegui abrir o login do Google. Tente de novo.')
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-card">
        <div className="login-emojis" aria-hidden>🐰 🎩 🫖 👑 🐛</div>
        <h1 className="logo">Alice in <span>OLM</span> Land</h1>
        <p className="muted">Decore suas falas, divirta-se e complete o pôster do musical!</p>
        <button className="btn btn-primary btn-big" onClick={signIn} disabled={busy}>
          {busy ? 'Abrindo o Google…' : 'Entrar com o Google da escola'}
        </button>
        <p className="tiny">Só contas @{SCHOOL_DOMAIN} podem entrar.</p>
        {(notice || error) && <p className="alert">{notice || error}</p>}
      </div>
    </main>
  )
}
