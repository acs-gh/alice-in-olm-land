import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import type { CastRow, Character } from '../types'
import { Avatar } from './Avatar'

export function AdminCast({ characters }: { characters: Character[] }) {
  const [rows, setRows] = useState<CastRow[] | null>(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [charId, setCharId] = useState(characters[0]?.id ?? '')
  const [actor, setActor] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () =>
    supabase.rpc('admin_cast').then(({ data, error }) => {
      if (error) setError("Couldn't load the cast.")
      else setRows(data as CastRow[])
    })
  useEffect(() => { load() }, [])

  async function save() {
    setError(''); setOk('')
    setBusy(true)
    const { error } = await supabase.rpc('admin_set_cast', { p_email: email, p_character: charId, p_actor: actor })
    setBusy(false)
    if (error) {
      setError(error.message.includes('@olmrio.com') ? 'The email must be an @olmrio.com address.' : "Couldn't save. Check the name and email.")
      return
    }
    setOk('Saved!')
    setActor(''); setEmail('')
    load()
  }

  async function remove(e: string) {
    if (!confirm(`Remove ${e} from the cast? They will keep their current character.`)) return
    const { error } = await supabase.rpc('admin_remove_cast', { p_email: e })
    if (error) setError("Couldn't remove.")
    else load()
  }

  const byChar = (id: string) => (rows ?? []).filter((r) => r.character_id === id)

  return (
    <>
      <div className="card">
        <h4>Assign an actor to a character</h4>
        <p className="tiny">When this person signs in, the site already knows their character and theme, and greets them as the character (also known as their name).</p>
        <div className="cast-form">
          <select className="search" value={charId} onChange={(e) => setCharId(e.target.value)}>
            {characters.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </select>
          <input className="search" placeholder="Actor's name (e.g. Sofia)" value={actor} onChange={(e) => setActor(e.target.value)} />
          <input className="search" type="email" placeholder="school email (@olmrio.com)" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn btn-primary" onClick={save} disabled={busy || !actor.trim() || !email.trim()}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
        {error && <p className="alert">{error}</p>}
        {ok && <p className="tiny">✅ {ok}</p>}
      </div>
      <div className="card">
        <h4>Cast list</h4>
        {characters.map((c) => {
          const list = byChar(c.id)
          return (
            <div key={c.id} className="admin-row">
              <Avatar c={c} size={44} />
              <div className="grow">
                <strong>{c.name}</strong>
                {list.length === 0 && <div className="tiny">No actor assigned yet</div>}
                {list.map((r) => (
                  <div key={r.email} className="tiny cast-item">
                    <span><b>{r.actor_name}</b> · {r.email} · {r.joined ? '✅ has signed in' : '⏳ not signed in yet'}</span>
                    <button className="btn btn-ghost small" onClick={() => remove(r.email)}>Remove</button>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
