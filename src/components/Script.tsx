import { useState } from 'react'
import type { GameData } from '../types'
import { Avatar } from './Avatar'

export function Script({ data, meId }: { data: GameData; meId: string }) {
  const [hide, setHide] = useState(false)
  const [shown, setShown] = useState<Set<number>>(new Set())
  const scenes = Array.from(new Set(data.lines.map((l) => l.scene)))

  const toggle = (id: number) =>
    setShown((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  return (
    <section className="screen">
      <h2 className="title">Roteiro 📜</h2>
      <label className="switch">
        <input type="checkbox" checked={hide} onChange={(e) => { setHide(e.target.checked); setShown(new Set()) }} />
        <span>Modo ensaio: esconder as minhas falas (toque para espiar)</span>
      </label>
      {scenes.map((s) => {
        const sceneLines = data.lines.filter((l) => l.scene === s)
        return (
          <div className="card" key={s}>
            <h4>Cena {s}: {sceneLines[0].scene_title}</h4>
            {sceneLines.map((l) => {
              const c = data.characters.find((x) => x.id === l.character_id)
              const mine = l.character_id === meId
              const covered = hide && mine && !shown.has(l.id)
              return (
                <div key={l.id} className={'script-line' + (mine ? ' mine-line' : '')}>
                  <Avatar c={c} size={36} />
                  <div>
                    <strong>{c?.name}</strong>
                    {covered ? (
                      <button className="peek" onClick={() => toggle(l.id)}>🙈 Toque para ver a sua fala</button>
                    ) : (
                      <p onClick={() => hide && mine && toggle(l.id)}>{l.line}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </section>
  )
}
