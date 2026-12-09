import { useEffect, useState } from 'react'
import type { Badge } from '../types'

// Uses public/poster.jpg if it exists, otherwise the sample poster (poster.svg).
function usePoster() {
  const base = import.meta.env.BASE_URL
  const [src, setSrc] = useState(`${base}poster.svg`)
  useEffect(() => {
    const img = new Image()
    img.onload = () => setSrc(`${base}poster.jpg`)
    img.src = `${base}poster.jpg`
  }, [base])
  return src
}

export function Puzzle({ badges, earned, name }: { badges: Badge[]; earned: string[]; name: string }) {
  const poster = usePoster()
  const byPiece = [...badges].sort((a, b) => a.piece - b.piece)
  const got = byPiece.filter((b) => earned.includes(b.id)).length
  const complete = got === 9

  return (
    <section className="screen">
      <h2 className="title">Achievements 🧩</h2>
      <p className="muted center">
        {complete
          ? `Poster complete! Congratulations, ${name}! 🎉👏`
          : `Each achievement unlocks a piece of the poster. ${9 - got} to go, ${name}!`}
      </p>
      <div className={'puzzle' + (complete ? ' done' : '')}>
        {byPiece.map((b) => {
          const row = Math.floor(b.piece / 3)
          const col = b.piece % 3
          const has = earned.includes(b.id)
          return (
            <div
              key={b.id}
              className={'piece' + (has ? ' has' : '')}
              style={{
                backgroundImage: has ? `url(${poster})` : undefined,
                backgroundSize: '300% 300%',
                backgroundPosition: `${col * 50}% ${row * 50}%`,
              }}
            >
              {!has && <span>?</span>}
            </div>
          )
        })}
      </div>
      <div className="card">
        {byPiece.map((b) => {
          const has = earned.includes(b.id)
          return (
            <div key={b.id} className={'badge-row' + (has ? ' has' : '')}>
              <span className="badge-icon">{has ? '🧩' : '🔒'}</span>
              <div>
                <strong>{b.name}</strong>
                <div className="tiny">{b.description}</div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
