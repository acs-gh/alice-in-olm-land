import { useState } from 'react'
import { supabase } from '../supabase'
import type { AnswerResult, Badge, Character, GameData, Question } from '../types'
import { Avatar } from './Avatar'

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
      setError('Não consegui criar uma pergunta agora. Tente de novo!')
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
      setError('Não consegui registrar a resposta. Tente de novo!')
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
    q?.q_type === 'before' ? 'Qual é a fala ANTES da sua?' : 'Qual é a fala DEPOIS da sua?'

  return (
    <section className="screen">
      <div className="hello">
        <Avatar c={me} size={64} />
        <div>
          <h2 className="title left">Vamos ensaiar, {me.name}! ✨</h2>
          <p className="muted">
            Sequência: <b>{data.profile.streak}</b> 🔥 · Melhor: <b>{data.profile.best_streak}</b>
          </p>
        </div>
      </div>

      {!q && (
        <div className="card">
          <p>Escolha o tipo de pergunta:</p>
          <div className="row wrap">
            <button className="btn btn-primary" onClick={() => next('before')} disabled={loading}>
              ⬅️ Fala antes da minha
            </button>
            <button className="btn btn-primary" onClick={() => next('after')} disabled={loading}>
              Fala depois da minha ➡️
            </button>
            <button className="btn btn-mint" onClick={() => next('mix')} disabled={loading}>
              🎲 Surpresa
            </button>
          </div>
        </div>
      )}

      {q && (
        <div className="card">
          <p className="tiny">Cena: {q.scene_title}</p>
          <p className="label">A sua fala:</p>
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
                  🎉 Isso aí, {me.name}! <b>+{result.points_gained} pontos</b>
                </p>
              ) : (
                <p>
                  💭 Quase, {me.name}! Quem fala é {charName(result.correct_line.character_id)}:
                  “{result.correct_line.text}”
                </p>
              )}
              {toast.map((b) => (
                <p key={b.id} className="badge-toast">
                  🧩 Nova peça do pôster: <b>{b.name}</b>!
                </p>
              ))}
              <button className="btn btn-primary" onClick={() => next()} disabled={loading}>
                Próxima ➜
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p className="alert">{error}</p>}
      {q && !result && (
        <button className="btn btn-ghost" onClick={() => setQ(null)}>
          Trocar tipo de pergunta
        </button>
      )}
    </section>
  )
}
