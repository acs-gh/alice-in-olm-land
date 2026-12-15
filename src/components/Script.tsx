import { useState } from 'react'
import type { GameData } from '../types'
import { Avatar } from './Avatar'
import { Rehearsal } from './Rehearsal'

export function Script({ data, meId, startScene }: { data: GameData; meId: string; startScene?: number }) {
  const [mode, setMode] = useState<'rehearse' | 'read'>('rehearse')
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
      <h2 className="title">Script 📜</h2>
      <div className="chips">
        <button className={'chip-btn' + (mode === 'rehearse' ? ' active' : '')} onClick={() => setMode('rehearse')}>🎤 Rehearse</button>
        <button className={'chip-btn' + (mode === 'read' ? ' active' : '')} onClick={() => setMode('read')}>📖 Read</button>
      </div>
      {mode === 'rehearse' && <Rehearsal startScene={startScene} data={data} me={data.characters.find((c) => c.id === meId)!} />}
      {mode === 'read' && <>
      <label className="switch">
        <input type="checkbox" checked={hide} onChange={(e) => { setHide(e.target.checked); setShown(new Set()) }} />
        <span>Rehearsal mode: hide my lines (tap to peek)</span>
      </label>
      {scenes.map((s) => {
        const sceneLines = data.lines.filter((l) => l.scene === s)
        return (
          <div className="card" key={s}>
            <h4>Scene {s}: {sceneLines[0].scene_title}</h4>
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
                      <button className="peek" onClick={() => toggle(l.id)}>🙈 Tap to see your line</button>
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
      </>}
    </section>
  )
}
