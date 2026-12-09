import { useState } from 'react'
import { supabase } from '../supabase'
import type { AnswerResult, Badge, Character, GameData, Question } from '../types'
import { Avatar } from './Avatar'
import { aka } from '../lib/names'

type Mode = 'before' | 'after' | 'mix'

export function Quiz({ data, me, onChange }: { data: GameData; me: Character; onChange: () => void }) {
  const [q, setQ] = useState<Question | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [mode, setMode] = useState<Mode>('mix')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState<Badge[]>([])

  async function next(m: Mode = mode) {
    setMode(m)
    setLoading(true)
    setError('')
    setPicked(null)
    setResult(null)
    setToast([])
    const type = m === 'mix' ? (Math.random() < 0.5 ? 'before' : 'after') : m
    const { data: res, error } = await supabase.rpc('new_question', { p_type: type })
    setLoading(false)
    if (error) {
      setError("Couldn't create a question right now. Try again!")
      return
    }
    setQ(res as Question)
  }

  async function answer(optionId: number) {
    if (!q || picked !== null) return
    setPicked(optionId)
    const { data: res, error } = await supabase.rpc('answer_question', {
      p_question: q.question_id,
      p_option: optionId,
    })
    if (error) {
      setError("Couldn't save your answer. Try again!")
      setPicked(null)
      return
    }
    const r = res as AnswerResult
    setResult(r)
    setToast(r.new_badges)
    onChange()
  }

  const charName = (id: string) => data.characters.find((c) => c.id === id)?.name ?? ''
  const prompt =
    q?.q_type === 'before' ? 'What is the line BEFORE yours?' : 'What is the line AFTER yours?'

  return (
    <section className="screen">
      <div className="hello">
        <Avatar c={me} size={64} />
        <div>
          <h2 className="title left">Let's rehearse, {me.name}{aka(data.profile)}! ✨</h2>
          <p className="muted">
            Streak: <b>{data.profile.streak}</b> 🔥 · Best: <b>{data.profile.best_streak}</b>
          </p>
        </div>
      </div>

      {!q && (
        <div className="card">
          <p>Choose a question type:</p>
          <div className="row wrap">
            <button className="btn btn-primary" onClick={() => next('before')} disabled={loading}>
              ⬅️ Line before mine
            </button>
            <button className="btn btn-primary" onClick={() => next('after')} disabled={loading}>
              Line after mine ➡️
            </button>
            <button className="btn btn-mint" onClick={() => next('mix')} disabled={loading}>
              🎲 Surprise me
            </button>
          </div>
        </div>
      )}

      {q && (
        <div className="card">
          <p className="tiny">Scene: {q.scene_title}</p>
          <p className="label">Your line:</p>
          <blockquote className="mine">{q.my_line}</blockquote>
          <h3 className="question">{prompt}</h3>
          <div className="options">
            {q.options.map((o) => {
              const isCorrect = result?.correct_line.id === o.id
              const isWrongPick = result && picked === o.id && !result.correct
              return (
                <button
                  key={o.id}
                  className={'option' + (isCorrect ? ' correct' : '') + (isWrongPick ? ' wrong' : '')}
                  onClick={() => answer(o.id)}
                  disabled={picked !== null}
                >
                  {o.text}
                </button>
              )
            })}
          </div>

          {result && (
            <div className={'feedback ' + (result.correct ? 'ok' : 'no')}>
              {result.correct ? (
                <p>
                  🎉 Nailed it, {me.name}! <b>+{result.points_gained} points</b>
                </p>
              ) : (
                <p>
                  💭 Close, {me.name}! It's {charName(result.correct_line.character_id)} who says:
                  “{result.correct_line.text}”
                </p>
              )}
              {toast.map((b) => (
                <p key={b.id} className="badge-toast">
                  🧩 New poster piece: <b>{b.name}</b>!
                </p>
              ))}
              <button className="btn btn-primary" onClick={() => next()} disabled={loading}>
                Next ➜
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p className="alert">{error}</p>}
      {q && !result && (
        <button className="btn btn-ghost" onClick={() => setQ(null)}>
          Change question type
        </button>
      )}
    </section>
  )
}
