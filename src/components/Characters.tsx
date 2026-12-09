import { useState } from 'react'
import type { GameData } from '../types'
import { Avatar } from './Avatar'

export function Characters({ data, meId }: { data: GameData; meId: string }) {
  const [sel, setSel] = useState(meId)
  const c = data.characters.find((x) => x.id === sel) ?? data.characters[0]
  const lines = data.lines.filter((l) => l.character_id === c.id)

  return (
    <section className="screen">
      <h2 className="title">Characters 🎭</h2>
      <div className="char-tabs">
        {data.characters.map((x) => (
          <button key={x.id} className={'char-tab' + (x.id === sel ? ' active' : '')} onClick={() => setSel(x.id)}>
            <Avatar c={x} size={56} />
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      <div className="card center">
        <Avatar c={c} size={140} />
        <h3 className="title">{c.name}{c.id === meId ? ' (you!)' : ''}</h3>
        <p className="muted">{c.description}</p>
        <p className="tiny">{lines.length} lines in the play</p>
      </div>
      <div className="card">
        <h4>{c.name}'s lines</h4>
        {lines.map((l) => (
          <p key={l.id} className="line-row">
            <span className="tiny">Scene {l.scene}</span> {l.line}
          </p>
        ))}
      </div>
    </section>
  )
}
