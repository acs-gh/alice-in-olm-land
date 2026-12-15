import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export function AdminSettings() {
  const [date, setDate] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    supabase.rpc('get_home').then(({ data }) => {
      const d = (data as { show_date: string | null } | null)?.show_date
      if (d) setDate(d)
    })
  }, [])

  const save = async (v: string | null) => {
    const { error } = await supabase.rpc('set_show_date', { p_date: v })
    setMsg(error ? "Couldn't save." : v ? 'Saved! The countdown is on the Home screen.' : 'Countdown removed.')
    if (!v) setDate('')
  }

  return (
    <div className="card">
      <h4>Show date 🎭</h4>
      <p className="tiny">Shown to every actor as a countdown on the Home screen.</p>
      <div className="row">
        <input type="date" className="search" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn btn-primary small" disabled={!date} onClick={() => save(date)}>Save</button>
        <button className="btn btn-ghost small" onClick={() => save(null)}>Remove</button>
      </div>
      {msg && <p className="tiny">{msg}</p>}
    </div>
  )
}
