import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Plus, X, Search, ChevronLeft, ChevronRight,
  Dumbbell, Calendar, LayoutDashboard, ListChecks,
  Trophy, Flame, Activity, Target
} from 'lucide-react'
import { api } from '../lib/api'
import GoalPanel from '../components/GoalPanel'

// ─────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────
const MUSCLE_GROUPS = [
  'All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
  'Legs (Quads)', 'Legs (Hamstrings)', 'Glutes', 'Calves',
  'Core', 'Full Body', 'Cardio',
]

const ACTIVITY_TYPES = ['Gym', 'Run', 'Sport', 'Rest', 'Other']

const ACTIVITY_COLOUR = {
  Gym:   'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Run:   'bg-green-500/20 text-green-300 border-green-500/30',
  Sport: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  Rest:  'bg-[#2e3138] text-[#9aa0a6] border-[#3e4148]',
  Other: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
}

const TABS = ['Dashboard', 'Exercises', 'Plan', 'Calendar']
const TAB_ICONS = { Dashboard: LayoutDashboard, Exercises: Dumbbell, Plan: ListChecks, Calendar: Calendar }

// ─────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().split('T')[0] }

function fmtDate(str) {
  if (!str) return ''
  return new Date(str + 'T00:00:00').toLocaleDateString('en-AU', {
    day: 'numeric', month: 'short', year: 'numeric'
  })
}

function fmtMins(n) {
  if (!n) return ''
  const h = Math.floor(n / 60), m = n % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

function kg(n) { return n ? `${n}kg` : '—' }

// Month grid helpers
function daysInMonth(year, month) { return new Date(year, month + 1, 0).getDate() }
function firstDayOfMonth(year, month) {
  const d = new Date(year, month, 1).getDay()
  return (d + 6) % 7  // Mon=0
}

// ─────────────────────────────────────────────────────────
//  SHARED UI
// ─────────────────────────────────────────────────────────
const inputCls = "w-full bg-[#13161a] border border-[#2e3138] rounded-lg px-3 py-2 text-[#e8eaed] text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
const labelCls = "block text-[#9aa0a6] text-xs mb-1.5"

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className={`bg-[#1e2124] border border-[#2e3138] rounded-xl ${wide ? 'w-full max-w-2xl' : 'w-full max-w-lg'} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e3138]">
          <h3 className="text-[#e8eaed] font-semibold text-sm">{title}</h3>
          <button onClick={onClose} className="text-[#5a5f66] hover:text-[#9aa0a6]"><X size={16} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

function FormRow({ label, children }) {
  return <div className="mb-4"><label className={labelCls}>{label}</label>{children}</div>
}

function SaveBtn({ onClick, label = 'Save' }) {
  return (
    <button onClick={onClick}
      className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg transition-colors">
      {label}
    </button>
  )
}


// ─────────────────────────────────────────────────────────
//  LOG SESSION MODAL
// ─────────────────────────────────────────────────────────
function LogSessionModal({ onClose, onSaved, exercises, prefillDate, prefillPlan }) {
  const [date,     setDate]     = useState(prefillDate || todayStr())
  const [planName, setPlanName] = useState(prefillPlan || '')
  const [duration, setDuration] = useState('')
  const [notes,    setNotes]    = useState('')
  const [rows,     setRows]     = useState([
    { exercise_name: '', set_num: 1, reps: '', weight: '', notes: '' }
  ])
  const [exSearch, setExSearch] = useState('')

  const addRow = () => setRows(r => [
    ...r,
    { exercise_name: '', set_num: r.length + 1, reps: '', weight: '', notes: '' }
  ])

  const setRow = (i, k, v) => setRows(r => r.map((row, idx) => idx === i ? { ...row, [k]: v } : row))

  const removeRow = (i) => setRows(r => r.filter((_, idx) => idx !== i))

  // Quick duplicate last exercise with incremented set number
  const dupExercise = (i) => {
    const src = rows[i]
    setRows(r => [...r, { ...src, set_num: src.set_num + 1 }])
  }

  const save = async () => {
    const cleanRows = rows
      .filter(r => r.exercise_name.trim())
      .map((r, i) => ({
        exercise_name: r.exercise_name.trim(),
        set_num: r.set_num || i + 1,
        reps: Number(r.reps) || 0,
        weight: Number(r.weight) || 0,
        notes: r.notes,
      }))
    await api.post('/gym/sessions', {
      date, plan_name: planName, duration_mins: Number(duration) || 0, notes, sets: cleanRows
    })
    onSaved()
    onClose()
  }

  const filteredEx = exercises.filter(e =>
    !exSearch || e.name.toLowerCase().includes(exSearch.toLowerCase())
  )

  return (
    <Modal title="Log Workout" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FormRow label="Date">
          <input className={inputCls} type="date" value={date} onChange={e => setDate(e.target.value)} />
        </FormRow>
        <FormRow label="Workout name">
          <input className={inputCls} value={planName} onChange={e => setPlanName(e.target.value)} placeholder="e.g. Push Day" />
        </FormRow>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FormRow label="Duration (mins)">
          <input className={inputCls} type="number" min="0" value={duration} onChange={e => setDuration(e.target.value)} placeholder="e.g. 75" />
        </FormRow>
        <FormRow label="Notes">
          <input className={inputCls} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Felt strong" />
        </FormRow>
      </div>

      {/* Sets table */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Sets</p>
          <div className="flex items-center gap-2">
            <input
              className="bg-[#13161a] border border-[#2e3138] rounded px-2 py-1 text-xs text-[#e8eaed] w-40"
              placeholder="Filter exercises..."
              value={exSearch}
              onChange={e => setExSearch(e.target.value)}
            />
            <button onClick={addRow} className="flex items-center gap-1 text-[#5a5f66] hover:text-[#9aa0a6] text-xs">
              <Plus size={12} /> Add row
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-[#3e4148] text-xs w-4 shrink-0">{i + 1}</span>
              {/* Exercise name with datalist autocomplete */}
              <input
                className="flex-1 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none focus:border-blue-500/50"
                list={`ex-list-${i}`}
                value={row.exercise_name}
                onChange={e => setRow(i, 'exercise_name', e.target.value)}
                placeholder="Exercise"
              />
              <datalist id={`ex-list-${i}`}>
                {filteredEx.map(e => <option key={e.id} value={e.name} />)}
              </datalist>
              <input
                className="w-14 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none focus:border-blue-500/50 text-center"
                type="number" min="0" value={row.weight} onChange={e => setRow(i, 'weight', e.target.value)}
                placeholder="kg"
              />
              <input
                className="w-12 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none focus:border-blue-500/50 text-center"
                type="number" min="0" value={row.reps} onChange={e => setRow(i, 'reps', e.target.value)}
                placeholder="reps"
              />
              <button onClick={() => dupExercise(i)} title="Duplicate as next set"
                className="text-[#3e4148] hover:text-[#9aa0a6] transition-colors">
                <Plus size={13} />
              </button>
              <button onClick={() => removeRow(i)} className="text-[#3e4148] hover:text-red-400 transition-colors">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <SaveBtn onClick={save} label="Save Session" />
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────
//  EXERCISE HISTORY MODAL
// ─────────────────────────────────────────────────────────
function ExerciseModal({ exercise, onClose }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    api.get(`/gym/exercises/${exercise.id}/history`).then(setData)
  }, [exercise.id])

  const pb = data?.pb

  return (
    <Modal title={exercise.name} onClose={onClose}>
      <p className="text-[#5a5f66] text-xs mb-4">{exercise.muscle_group}</p>

      {/* PBs */}
      {pb && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="bg-[#13161a] rounded-lg p-3 text-center">
            <p className="text-[#5a5f66] text-xs">Best weight</p>
            <p className="text-[#e8eaed] font-bold text-lg">{kg(pb.best_weight)}</p>
            <p className="text-[#5a5f66] text-xs">{pb.best_reps} reps</p>
          </div>
          <div className="bg-[#13161a] rounded-lg p-3 text-center">
            <p className="text-[#5a5f66] text-xs">Est. 1RM</p>
            <p className="text-amber-400 font-bold text-lg">{pb.estimated_1rm ? `${pb.estimated_1rm}kg` : '—'}</p>
          </div>
          <div className="bg-[#13161a] rounded-lg p-3 text-center">
            <p className="text-[#5a5f66] text-xs">Last session</p>
            <p className="text-[#e8eaed] font-bold text-sm">{kg(pb.last_weight)}</p>
            <p className="text-[#5a5f66] text-xs">{pb.last_reps} reps</p>
          </div>
        </div>
      )}

      {/* History */}
      <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-2">History</p>
      {!data || data.history.length === 0 ? (
        <p className="text-[#3e4148] text-sm py-4 text-center">No sessions logged yet</p>
      ) : (
        <div className="space-y-3">
          {data.history.map((h, i) => (
            <div key={h.session_id} className="border-b border-[#2e3138] pb-3 last:border-0">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[#9aa0a6] text-xs">{fmtDate(h.date)}</p>
                {i === 0 && <span className="text-blue-400 text-xs">Last session</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {h.sets.map((s, j) => (
                  <span key={j} className="bg-[#13161a] border border-[#2e3138] rounded px-2 py-0.5 text-xs text-[#e8eaed]">
                    {s.weight ? `${s.weight}kg × ${s.reps}` : `${s.reps} reps`}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {exercise.notes && (
        <div className="mt-4 pt-4 border-t border-[#2e3138]">
          <p className="text-[#5a5f66] text-xs">{exercise.notes}</p>
        </div>
      )}
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────
//  DASHBOARD TAB
// ─────────────────────────────────────────────────────────
function DashboardTab({ sessions, activity, stats, onLogSession, onViewSession }) {
  const today = todayStr()
  const todayActivity = activity.filter(a => a.date === today)
  const lastSession   = sessions[0]

  // Weekly dots: Mon–Sun of current week
  const weekDots = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + i)
    const str = d.toISOString().split('T')[0]
    const act = activity.find(a => a.date === str)
    return { str, act, isToday: str === today }
  })

  return (
    <div className="space-y-5">
      {/* Stats strip */}
      <div className="flex gap-8 px-1">
        {[
          { icon: Flame,    label: 'Streak',         value: `${stats.streak_days ?? 0} days`,      colour: 'text-orange-400' },
          { icon: Activity, label: 'Sessions/week',  value: stats.sessions_this_week ?? 0,          colour: 'text-blue-400'   },
          { icon: Trophy,   label: 'Total sessions', value: stats.total_sessions ?? 0,              colour: 'text-amber-400'  },
        ].map(s => (
          <div key={s.label} className="flex items-center gap-2">
            <s.icon size={15} className={s.colour} />
            <span className="text-[#e8eaed] font-bold">{s.value}</span>
            <span className="text-[#5a5f66] text-xs">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Weekly activity bar */}
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
        <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">This week</p>
        <div className="flex gap-2">
          {weekDots.map(({ str, act, isToday }) => (
            <div key={str} className="flex-1 flex flex-col items-center gap-1">
              <div className={`w-full h-8 rounded-lg border flex items-center justify-center text-xs transition-colors ${
                act
                  ? ACTIVITY_COLOUR[act.activity_type] || ACTIVITY_COLOUR.Other
                  : isToday ? 'border-[#3e4148] bg-[#22252a]' : 'border-[#2e3138] bg-transparent'
              }`}>
                {act ? act.activity_type.slice(0, 3) : ''}
              </div>
              <span className={`text-xs ${isToday ? 'text-blue-400' : 'text-[#3e4148]'}`}>
                {['M','T','W','T','F','S','S'][weekDots.indexOf(weekDots.find(w => w.str === str))]}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Today */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Today</p>
            <button onClick={onLogSession}
              className="flex items-center gap-1 text-[#5a5f66] hover:text-[#9aa0a6] text-xs transition-colors">
              <Plus size={12} /> Log
            </button>
          </div>
          {todayActivity.length === 0 ? (
            <p className="text-[#3e4148] text-sm">Nothing logged today</p>
          ) : (
            <div className="space-y-1">
              {todayActivity.map(a => (
                <div key={a.id} className={`text-xs px-2 py-1 rounded border inline-flex mr-1 ${ACTIVITY_COLOUR[a.activity_type]}`}>
                  {a.label || a.activity_type}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Last session */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4 cursor-pointer hover:border-[#3e4148] transition-colors"
          onClick={() => lastSession && onViewSession(lastSession)}>
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Last session</p>
          {!lastSession ? (
            <p className="text-[#3e4148] text-sm">No sessions yet</p>
          ) : (
            <>
              <p className="text-[#e8eaed] font-semibold text-sm">{lastSession.plan_name || 'Workout'}</p>
              <p className="text-[#5a5f66] text-xs mt-0.5">{fmtDate(lastSession.date)}{lastSession.duration_mins ? ` · ${fmtMins(lastSession.duration_mins)}` : ''}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {[...new Set(lastSession.sets.map(s => s.exercise_name))].slice(0, 4).map(n => (
                  <span key={n} className="text-xs text-[#5a5f66] bg-[#22252a] px-1.5 py-0.5 rounded">{n}</span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  EXERCISES TAB
// ─────────────────────────────────────────────────────────
function ExercisesTab({ exercises, onRefresh }) {
  const [group,      setGroup]      = useState('All')
  const [search,     setSearch]     = useState('')
  const [selected,   setSelected]   = useState(null)
  const [showAdd,    setShowAdd]    = useState(false)
  const [newEx,      setNewEx]      = useState({ name: '', muscle_group: 'Chest', notes: '' })

  const filtered = exercises
    .filter(e => group === 'All' || e.muscle_group === group)
    .filter(e => !search || e.name.toLowerCase().includes(search.toLowerCase()))

  // Group for display
  const grouped = filtered.reduce((acc, e) => {
    acc[e.muscle_group] = acc[e.muscle_group] || []
    acc[e.muscle_group].push(e)
    return acc
  }, {})

  const saveCustom = async () => {
    if (!newEx.name.trim()) return
    await api.post('/gym/exercises', { ...newEx, is_custom: true })
    setShowAdd(false)
    setNewEx({ name: '', muscle_group: 'Chest', notes: '' })
    onRefresh()
  }

  const deleteEx = async (e, id) => {
    e.stopPropagation()
    await api.delete(`/gym/exercises/${id}`)
    onRefresh()
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-14rem)]">
      {/* Left: filters */}
      <div className="w-44 shrink-0 flex flex-col gap-1 overflow-y-auto">
        {MUSCLE_GROUPS.map(g => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`text-left px-3 py-2 rounded-lg text-sm transition-all ${
              group === g ? 'bg-[#2e3138] text-[#e8eaed]' : 'text-[#5a5f66] hover:text-[#9aa0a6] hover:bg-[#1e2124]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Right: list */}
      <div className="flex-1 flex flex-col gap-3 overflow-hidden">
        <div className="flex gap-2 shrink-0">
          <div className="flex-1 relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5a5f66]" />
            <input className={`${inputCls} pl-8`} placeholder="Search exercises..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 rounded-lg transition-colors">
            <Plus size={14} /> Custom
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4">
          {Object.entries(grouped).map(([grp, exs]) => (
            <div key={grp}>
              {group === 'All' && (
                <p className="text-[#5a5f66] text-xs font-semibold uppercase tracking-wider mb-2 sticky top-0 bg-[#1a1c1e] py-1">{grp}</p>
              )}
              <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
                {exs.map((e, i) => (
                  <div
                    key={e.id}
                    onClick={() => setSelected(e)}
                    className={`flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-[#22252a] transition-colors group ${i > 0 ? 'border-t border-[#2e3138]' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#e8eaed] text-sm">{e.name}</span>
                      {e.is_custom && <span className="text-xs text-amber-400/60 border border-amber-400/20 px-1 rounded">custom</span>}
                    </div>
                    {e.is_custom && (
                      <button onClick={ev => deleteEx(ev, e.id)} className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity">
                        <X size={13} className="text-[#9aa0a6]" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-[#3e4148] text-sm text-center py-12">No exercises found</p>
          )}
        </div>
      </div>

      {selected && <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />}

      {showAdd && (
        <Modal title="Add Custom Exercise" onClose={() => setShowAdd(false)}>
          <FormRow label="Name">
            <input className={inputCls} value={newEx.name} onChange={e => setNewEx(x => ({...x, name: e.target.value}))} placeholder="e.g. Cable Pull Through" />
          </FormRow>
          <FormRow label="Muscle group">
            <select className={inputCls} value={newEx.muscle_group} onChange={e => setNewEx(x => ({...x, muscle_group: e.target.value}))}>
              {MUSCLE_GROUPS.filter(g => g !== 'All').map(g => <option key={g}>{g}</option>)}
            </select>
          </FormRow>
          <FormRow label="Notes (optional)">
            <input className={inputCls} value={newEx.notes} onChange={e => setNewEx(x => ({...x, notes: e.target.value}))} placeholder="e.g. Keep hips hinged" />
          </FormRow>
          <SaveBtn onClick={saveCustom} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  PLAN TAB
// ─────────────────────────────────────────────────────────
function PlanTab({ exercises, onLogSession }) {
  const [plans,     setPlans]     = useState([])
  const [selected,  setSelected]  = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editPlan,  setEditPlan]  = useState(null)
  const [form,      setForm]      = useState({ name: '', day_label: '', notes: '', exercises: [] })

  const load = useCallback(() => api.get('/gym/plans').then(setPlans), [])
  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setForm({ name: '', day_label: '', notes: '', exercises: [{ exercise_name: '', target_sets: 3, target_reps: '8', target_weight: 0, order_num: 0 }] })
    setEditPlan(null)
    setShowModal(true)
  }

  const openEdit = (p) => {
    setForm({
      name: p.name, day_label: p.day_label, notes: p.notes,
      exercises: p.exercises.map(e => ({ ...e }))
    })
    setEditPlan(p)
    setShowModal(true)
  }

  const addEx = () => setForm(f => ({ ...f, exercises: [...f.exercises, { exercise_name: '', target_sets: 3, target_reps: '8', target_weight: 0, order_num: f.exercises.length }] }))
  const setExField = (i, k, v) => setForm(f => ({ ...f, exercises: f.exercises.map((e, idx) => idx === i ? { ...e, [k]: v } : e) }))
  const removeEx = (i) => setForm(f => ({ ...f, exercises: f.exercises.filter((_, idx) => idx !== i) }))

  const save = async () => {
    if (!form.name.trim()) return
    if (editPlan) {
      await api.put(`/gym/plans/${editPlan.id}`, form)
    } else {
      await api.post('/gym/plans', form)
    }
    setShowModal(false)
    load()
  }

  const deletePlan = async (id) => {
    await api.delete(`/gym/plans/${id}`)
    if (selected?.id === id) setSelected(null)
    load()
  }

  const exNames = exercises.map(e => e.name)

  // Fetch last session for this plan name to show "beat last session" hints
  const [lastSessionMap, setLastSessionMap] = useState({})
  useEffect(() => {
    api.get('/gym/sessions').then(sessions => {
      const map = {}
      sessions.forEach(s => {
        if (!map[s.plan_name]) map[s.plan_name] = s
      })
      setLastSessionMap(map)
    })
  }, [])

  return (
    <div className="flex gap-4 h-[calc(100vh-14rem)]">
      {/* Plan list */}
      <div className="w-56 shrink-0 flex flex-col gap-2">
        <button onClick={openCreate}
          className="flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm py-2 rounded-lg transition-colors">
          <Plus size={14} /> New plan
        </button>
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {plans.map(p => (
            <div
              key={p.id}
              onClick={() => setSelected(p)}
              className={`rounded-xl border p-3 cursor-pointer transition-all group ${
                selected?.id === p.id ? 'border-blue-500/50 bg-blue-500/5' : 'border-[#2e3138] bg-[#1e2124] hover:border-[#3e4148]'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[#e8eaed] text-sm font-medium">{p.name}</p>
                  {p.day_label && <p className="text-[#5a5f66] text-xs">{p.day_label}</p>}
                  <p className="text-[#3e4148] text-xs mt-0.5">{p.exercises.length} exercise{p.exercises.length !== 1 ? 's' : ''}</p>
                </div>
                <button onClick={e => { e.stopPropagation(); deletePlan(p.id) }}
                  className="opacity-0 group-hover:opacity-30 hover:!opacity-70 transition-opacity mt-0.5">
                  <X size={13} className="text-[#9aa0a6]" />
                </button>
              </div>
            </div>
          ))}
          {plans.length === 0 && <p className="text-[#3e4148] text-xs text-center pt-6">No plans yet</p>}
        </div>
      </div>

      {/* Plan detail */}
      <div className="flex-1 overflow-y-auto">
        {!selected ? (
          <div className="flex items-center justify-center h-full text-[#3e4148] text-sm">Select a plan</div>
        ) : (
          <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-[#2e3138]">
              <div>
                <h3 className="text-[#e8eaed] font-bold">{selected.name}</h3>
                {selected.day_label && <p className="text-[#5a5f66] text-xs">{selected.day_label}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => onLogSession(selected.name)}
                  className="flex items-center gap-1.5 bg-green-600/80 hover:bg-green-600 text-white text-xs px-3 py-1.5 rounded-lg transition-colors">
                  Start workout
                </button>
                <button onClick={() => openEdit(selected)}
                  className="text-[#5a5f66] hover:text-[#9aa0a6] text-xs px-3 py-1.5 rounded-lg border border-[#2e3138] transition-all">
                  Edit
                </button>
              </div>
            </div>
            {selected.notes && <p className="px-4 py-2 text-[#5a5f66] text-xs border-b border-[#2e3138]">{selected.notes}</p>}

            <div className="divide-y divide-[#2e3138]">
              {selected.exercises.map((e, i) => {
                const last = lastSessionMap[selected.name]
                const lastSets = last?.sets?.filter(s => s.exercise_name === e.exercise_name) || []
                const lastBest = lastSets.reduce((best, s) => s.weight > (best?.weight || 0) ? s : best, null)
                return (
                  <div key={i} className="flex items-center gap-4 px-4 py-3">
                    <span className="text-[#3e4148] text-xs w-5 shrink-0">{i + 1}</span>
                    <div className="flex-1">
                      <p className="text-[#e8eaed] text-sm">{e.exercise_name}</p>
                      <p className="text-[#5a5f66] text-xs">{e.target_sets} × {e.target_reps}{e.target_weight ? ` @ ${e.target_weight}kg` : ''}</p>
                    </div>
                    {lastBest && (
                      <div className="text-right">
                        <p className="text-[#3e4148] text-xs">Last: {lastBest.weight ? `${lastBest.weight}kg × ${lastBest.reps}` : `${lastBest.reps} reps`}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title={editPlan ? 'Edit Plan' : 'New Plan'} onClose={() => setShowModal(false)} wide>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <FormRow label="Plan name">
              <input className={inputCls} value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="e.g. Push Day" />
            </FormRow>
            <FormRow label="Day label (optional)">
              <input className={inputCls} value={form.day_label} onChange={e => setForm(f => ({...f, day_label: e.target.value}))} placeholder="e.g. Monday" />
            </FormRow>
          </div>

          <div className="mb-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Exercises</p>
              <button onClick={addEx} className="flex items-center gap-1 text-[#5a5f66] hover:text-[#9aa0a6] text-xs">
                <Plus size={12} /> Add
              </button>
            </div>
            <div className="space-y-2">
              {form.exercises.map((e, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[#3e4148] text-xs w-4">{i + 1}</span>
                  <input
                    className="flex-1 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none focus:border-blue-500/50"
                    list="plan-ex-list"
                    value={e.exercise_name}
                    onChange={ev => setExField(i, 'exercise_name', ev.target.value)}
                    placeholder="Exercise name"
                  />
                  <input className="w-10 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none text-center"
                    type="number" min="1" value={e.target_sets} onChange={ev => setExField(i, 'target_sets', +ev.target.value)} title="Sets" />
                  <span className="text-[#3e4148] text-xs">×</span>
                  <input className="w-14 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none"
                    value={e.target_reps} onChange={ev => setExField(i, 'target_reps', ev.target.value)} placeholder="reps" title="Reps" />
                  <input className="w-14 bg-[#13161a] border border-[#2e3138] rounded px-2 py-1.5 text-[#e8eaed] text-xs focus:outline-none"
                    type="number" min="0" value={e.target_weight || ''} onChange={ev => setExField(i, 'target_weight', +ev.target.value)} placeholder="kg" title="Target kg" />
                  <button onClick={() => removeEx(i)} className="text-[#3e4148] hover:text-red-400 transition-colors">
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <datalist id="plan-ex-list">
              {exNames.map(n => <option key={n} value={n} />)}
            </datalist>
          </div>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  SESSION VIEW MODAL
// ─────────────────────────────────────────────────────────
function SessionModal({ session, onClose, onDelete }) {
  // Group sets by exercise
  const grouped = session.sets.reduce((acc, s) => {
    acc[s.exercise_name] = acc[s.exercise_name] || []
    acc[s.exercise_name].push(s)
    return acc
  }, {})

  return (
    <Modal title={session.plan_name || 'Workout'} onClose={onClose}>
      <div className="flex items-center gap-3 mb-4 text-[#5a5f66] text-xs">
        <span>{fmtDate(session.date)}</span>
        {session.duration_mins > 0 && <span>· {fmtMins(session.duration_mins)}</span>}
      </div>
      {session.notes && <p className="text-[#9aa0a6] text-sm mb-4">{session.notes}</p>}

      <div className="space-y-3">
        {Object.entries(grouped).map(([name, sets]) => (
          <div key={name}>
            <p className="text-[#9aa0a6] text-xs font-medium mb-1">{name}</p>
            <div className="flex flex-wrap gap-1.5">
              {sets.sort((a,b) => a.set_num - b.set_num).map((s, i) => (
                <span key={i} className="bg-[#13161a] border border-[#2e3138] rounded px-2 py-0.5 text-xs text-[#e8eaed]">
                  {s.weight ? `${s.weight}kg × ${s.reps}` : `${s.reps} reps`}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => { onDelete(session.id); onClose() }}
        className="mt-5 w-full py-2 text-red-400/60 hover:text-red-400 text-sm border border-[#2e3138] rounded-lg transition-colors"
      >
        Delete session
      </button>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────
//  CALENDAR TAB
// ─────────────────────────────────────────────────────────
function CalendarTab({ sessions, activity, onLogSession, onRefreshActivity }) {
  const now = new Date()
  const [year,  setYear]  = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [dayModal, setDayModal] = useState(null) // date string
  const [logActivity, setLogActivity] = useState(null) // date string for new activity
  const [actForm, setActForm] = useState({ activity_type: 'Gym', label: '', duration_mins: '', notes: '' })

  const today = todayStr()
  const days  = daysInMonth(year, month)
  const start = firstDayOfMonth(year, month)

  const actByDate   = {}
  activity.forEach(a => { actByDate[a.date] = actByDate[a.date] || []; actByDate[a.date].push(a) })
  const sessByDate  = {}
  sessions.forEach(s => { sessByDate[s.date] = sessByDate[s.date] || []; sessByDate[s.date].push(s) })

  const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

  const prevMonth = () => { if (month === 0) { setYear(y => y-1); setMonth(11) } else setMonth(m => m-1) }
  const nextMonth = () => { if (month === 11) { setYear(y => y+1); setMonth(0) } else setMonth(m => m+1) }

  const cells = []
  for (let i = 0; i < start; i++) cells.push(null)
  for (let d = 1; d <= days; d++) cells.push(d)

  const saveActivity = async () => {
    if (!logActivity) return
    await api.post('/gym/activity', {
      date: logActivity,
      activity_type: actForm.activity_type,
      label: actForm.label,
      duration_mins: Number(actForm.duration_mins) || 0,
      notes: actForm.notes,
    })
    setLogActivity(null)
    setActForm({ activity_type: 'Gym', label: '', duration_mins: '', notes: '' })
    onRefreshActivity()
  }

  const deleteActivity = async (id) => {
    await api.delete(`/gym/activity/${id}`)
    onRefreshActivity()
  }

  return (
    <div>
      {/* Month nav */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={prevMonth} className="p-1 text-[#5a5f66] hover:text-[#9aa0a6]"><ChevronLeft size={16} /></button>
        <h3 className="text-[#e8eaed] font-semibold">{MONTH_NAMES[month]} {year}</h3>
        <button onClick={nextMonth} className="p-1 text-[#5a5f66] hover:text-[#9aa0a6]"><ChevronRight size={16} /></button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
          <div key={d} className="text-center text-[#5a5f66] text-xs py-1">{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`e-${i}`} />
          const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
          const acts    = actByDate[dateStr] || []
          const isToday = dateStr === today

          return (
            <div
              key={dateStr}
              onClick={() => setDayModal(dateStr)}
              className={`min-h-14 rounded-lg border p-1.5 cursor-pointer transition-all hover:border-[#3e4148] ${
                isToday ? 'border-blue-500/40 bg-blue-500/5' : 'border-[#2e3138] bg-[#1e2124]'
              }`}
            >
              <p className={`text-xs mb-1 ${isToday ? 'text-blue-400 font-bold' : 'text-[#5a5f66]'}`}>{d}</p>
              <div className="flex flex-wrap gap-0.5">
                {acts.slice(0, 3).map((a, j) => (
                  <span key={j} className={`text-xs px-1 rounded ${ACTIVITY_COLOUR[a.activity_type]}`}>
                    {a.activity_type.slice(0,1)}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Day detail modal */}
      {dayModal && (
        <Modal title={fmtDate(dayModal)} onClose={() => setDayModal(null)}>
          <div className="space-y-2 mb-4">
            {(actByDate[dayModal] || []).map(a => (
              <div key={a.id} className={`flex items-center justify-between px-3 py-2 rounded-lg border ${ACTIVITY_COLOUR[a.activity_type]}`}>
                <div>
                  <span className="text-sm font-medium">{a.label || a.activity_type}</span>
                  {a.duration_mins > 0 && <span className="text-xs opacity-70 ml-2">{fmtMins(a.duration_mins)}</span>}
                  {a.notes && <p className="text-xs opacity-60 mt-0.5">{a.notes}</p>}
                </div>
                <button onClick={() => deleteActivity(a.id)} className="opacity-40 hover:opacity-80"><X size={13} /></button>
              </div>
            ))}
            {(actByDate[dayModal] || []).length === 0 && (
              <p className="text-[#3e4148] text-sm text-center py-3">Nothing logged</p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => { setDayModal(null); setLogActivity(dayModal) }}
              className="flex-1 py-2 text-sm bg-[#22252a] border border-[#2e3138] text-[#9aa0a6] hover:text-[#e8eaed] rounded-lg transition-colors"
            >
              Log activity
            </button>
            <button
              onClick={() => { setDayModal(null); onLogSession(null, dayModal) }}
              className="flex-1 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              Log workout
            </button>
          </div>
        </Modal>
      )}

      {/* Log activity modal */}
      {logActivity && (
        <Modal title={`Log Activity — ${fmtDate(logActivity)}`} onClose={() => setLogActivity(null)}>
          <FormRow label="Type">
            <select className={inputCls} value={actForm.activity_type} onChange={e => setActForm(f => ({...f, activity_type: e.target.value}))}>
              {ACTIVITY_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </FormRow>
          <FormRow label="Label">
            <input className={inputCls} value={actForm.label} onChange={e => setActForm(f => ({...f, label: e.target.value}))} placeholder="e.g. Leg Day, 5km run" />
          </FormRow>
          <FormRow label="Duration (mins)">
            <input className={inputCls} type="number" min="0" value={actForm.duration_mins} onChange={e => setActForm(f => ({...f, duration_mins: e.target.value}))} placeholder="e.g. 60" />
          </FormRow>
          <FormRow label="Notes">
            <input className={inputCls} value={actForm.notes} onChange={e => setActForm(f => ({...f, notes: e.target.value}))} placeholder="e.g. Felt great" />
          </FormRow>
          <SaveBtn onClick={saveActivity} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  GYM PAGE
// ─────────────────────────────────────────────────────────
export default function Gym() {
  const [tab,       setTab]       = useState('Dashboard')
  const [exercises, setExercises] = useState([])
  const [sessions,  setSessions]  = useState([])
  const [activity,  setActivity]  = useState([])
  const [stats,     setStats]     = useState({})
  const [logModal,  setLogModal]  = useState(null)   // null | { planName, date }
  const [viewSession, setViewSession] = useState(null)

  const loadExercises = useCallback(() => api.get('/gym/exercises').then(setExercises), [])
  const loadSessions  = useCallback(() => api.get('/gym/sessions').then(setSessions), [])
  const loadActivity  = useCallback(() => api.get('/gym/activity').then(setActivity), [])
  const loadStats     = useCallback(() => api.get('/gym/stats').then(setStats), [])

  const loadAll = useCallback(() =>
    Promise.all([loadExercises(), loadSessions(), loadActivity(), loadStats()]),
    [loadExercises, loadSessions, loadActivity, loadStats]
  )

  useEffect(() => { loadAll() }, [loadAll])

  const openLogSession = (planName = null, date = null) =>
    setLogModal({ planName: planName || '', date: date || todayStr() })

  const deleteSession = async (id) => {
    await api.delete(`/gym/sessions/${id}`)
    loadSessions(); loadStats()
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="mb-3 shrink-0">
        <h2 className="text-xl font-bold text-[#e8eaed]">Gym</h2>
        <p className="text-[#5a5f66] text-xs mt-0.5">
          {new Date().toLocaleDateString('en-AU', { weekday:'long', day:'numeric', month:'long' })}
        </p>
      </div>

      <GoalPanel section="gym" />

      {/* Tabs */}
      <div className="flex gap-1 mb-5 shrink-0">
        {TABS.map(t => {
          const Icon = TAB_ICONS[t]
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t ? 'bg-[#2e3138] text-[#e8eaed]' : 'text-[#5a5f66] hover:text-[#9aa0a6] hover:bg-[#1e2124]'
              }`}
            >
              <Icon size={13} />
              {t}
            </button>
          )
        })}
        {/* Log session button always visible */}
        <button
          onClick={() => openLogSession()}
          className="ml-auto flex items-center gap-1.5 bg-green-600/80 hover:bg-green-600 text-white text-sm px-3 py-2 rounded-lg transition-colors"
        >
          <Plus size={14} /> Log session
        </button>
      </div>

      {/* Tab content */}
      <div className="flex-1">
        {tab === 'Dashboard' && (
          <DashboardTab
            sessions={sessions} activity={activity} stats={stats}
            onLogSession={() => openLogSession()}
            onViewSession={setViewSession}
          />
        )}
        {tab === 'Exercises' && (
          <ExercisesTab exercises={exercises} onRefresh={loadExercises} />
        )}
        {tab === 'Plan' && (
          <PlanTab exercises={exercises} onLogSession={(name) => openLogSession(name)} />
        )}
        {tab === 'Calendar' && (
          <CalendarTab
            sessions={sessions} activity={activity}
            onLogSession={(name, date) => openLogSession(name, date)}
            onRefreshActivity={() => { loadActivity(); loadStats() }}
          />
        )}
      </div>

      {/* Modals */}
      {logModal && (
        <LogSessionModal
          exercises={exercises}
          prefillDate={logModal.date}
          prefillPlan={logModal.planName}
          onSaved={() => { loadSessions(); loadActivity(); loadStats() }}
          onClose={() => setLogModal(null)}
        />
      )}

      {viewSession && (
        <SessionModal
          session={viewSession}
          onClose={() => setViewSession(null)}
          onDelete={(id) => { deleteSession(id); setViewSession(null) }}
        />
      )}
    </div>
  )
}
