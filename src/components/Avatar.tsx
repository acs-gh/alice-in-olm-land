import { useEffect, useState } from 'react'
import type { Character } from '../types'

// Foto do personagem em public/personagens/<id>.jpg (ex.: alice.jpg).
// Se a foto nao existir, mostra o emoji.
export function Avatar({ c, size = 56 }: { c?: Character | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [c?.id])
  if (!c) return null
  if (broken) {
    return (
      <span className="avatar avatar-emoji" style={{ width: size, height: size, fontSize: size * 0.55 }}>
        {c.emoji}
      </span>
    )
  }
  return (
    <img
      className="avatar"
      src={`${import.meta.env.BASE_URL}personagens/${c.id}.jpg`}
      width={size}
      height={size}
      alt={c.name}
      onError={() => setBroken(true)}
    />
  )
}
