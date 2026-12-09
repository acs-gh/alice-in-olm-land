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
      setError('Não deu certo, tente de novo.')
      setBusy(null)
      return
    }
    onDone()
  }

  return (
    <main className="screen">
      <h2 className="title">Quem é você na peça? 🎭</h2>
      <p className="muted center">Escolha o seu personagem. A partir daí eu vou te chamar pelo nome dele!</p>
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
            <span className="tiny">{busy === c.id ? 'Escolhendo…' : c.description}</span>
          </button>
        ))}
      </div>
      {error && <p className="alert">{error}</p>}
      {onCancel && (
        <button className="btn btn-ghost" onClick={onCancel}>
          Voltar
        </button>
      )}
    </main>
  )
}
