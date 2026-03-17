import { useState, useEffect } from 'react'
import { Target } from 'lucide-react'
import { api } from '../lib/api'

const LABELS = {
  school: 'School goal',
  gym:    'Gym goal',
  work:   'Work goal',
  money:  'Money goal',
  life:   'Life goal',
}

const COLOURS = {
  school: 'text-blue-400',
  gym:    'text-green-400',
  work:   'text-amber-400',
  money:  'text-emerald-400',
  life:   'text-purple-400',
}

export default function GoalPanel({ section }) {
  const [text,    setText]    = useState('')
  const [editing, setEditing] = useState(false)
  const [draft,   setDraft]   = useState('')

  useEffect(() => {
    api.get(`/goals/${section}`).then(g => setText(g.text))
  }, [section])

  const save = async () => {
    await api.put(`/goals/${section}`, { text: draft })
    setText(draft)
    setEditing(false)
  }

  return (
    <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl px-4 py-3 flex items-start gap-3 mb-5">
      <Target size={15} className={`${COLOURS[section] || 'text-[#5a5f66]'} mt-0.5 shrink-0`} />
      <div className="flex-1 min-w-0">
        <p className="text-[#5a5f66] text-xs mb-1">{LABELS[section] || 'Goal'}</p>
        {editing ? (
          <div className="flex gap-2">
            <input
              className="flex-1 bg-[#13161a] border border-[#2e3138] rounded-lg px-3 py-1.5 text-[#e8eaed] text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }}
              autoFocus
              placeholder={`Set a ${section} goal...`}
            />
            <button onClick={save} className="text-green-400 text-xs px-2 shrink-0">Save</button>
            <button onClick={() => setEditing(false)} className="text-[#5a5f66] text-xs px-1 shrink-0">✕</button>
          </div>
        ) : (
          <button onClick={() => { setDraft(text); setEditing(true) }} className="text-left w-full">
            {text
              ? <span className="text-[#e8eaed] text-sm">{text}</span>
              : <span className="text-[#3e4148] text-sm italic">Set a goal...</span>
            }
          </button>
        )}
      </div>
    </div>
  )
}
