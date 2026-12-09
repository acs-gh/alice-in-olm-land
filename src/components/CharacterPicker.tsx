import { useState } from 'react'
import { supabase } from '../supabase'
import type { Character } from '../types'
import { Avatar } from './Avatar'

export function CharacterPicker({
  characters,
  current,
  onDone,
  onCancel,
}: {
  characters: Character[]
  current?: string | null
  onDone: () => void
  onCancel?: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function pick(id: string) {
    setBusy(id)
    setError('')
    const { error } = await supabase.rpc('set_character', { p_character: id })
    if (error) {
      setError('Something went wrong, please try again.')
      setBusy(null)
      return
    }
    onDone()
  }

  return (
    <main className="screen">
      <h2 className="title">Who are you in the play? 🎭</h2>
      <p className="muted center">Pick your character. From now on I'll call you by their name!</p>
      <div className="grid-chars">
        {characters.map((c) => (
          <button
            key={c.id}
            className={'char-card' + (c.id === current ? ' selected' : '')}
            onClick={() => pick(c.id)}
            disabled={busy !== null}
          >
            <Avatar c={c} size={84} />
            <strong>{c.name}</strong>
            <span className="tiny">{busy === c.id ? 'Choosing…' : c.description}</span>
          </button>
        ))}
      </div>
      {error && <p className="alert">{error}</p>}
      {onCancel && (
        <button className="btn btn-ghost" onClick={onCancel}>
          Back
        </button>
      )}
    </main>
  )
}
