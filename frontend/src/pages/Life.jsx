import { useState, useEffect, useCallback } from 'react'
import {
  Plus, X, ChevronLeft, ChevronRight,
  Target, Calendar, CheckSquare, StickyNote,
  LayoutDashboard, Flame, AlertCircle, Clock
} from 'lucide-react'
import { api } from '../lib/api'
import GoalPanel from '../components/GoalPanel'

// ─────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────
const TABS = ['Dashboard', 'Calendar', 'Goals', 'Habits', 'Notes']
const TAB_ICONS = {
  Dashboard: LayoutDashboard, Calendar, Goals: Target,
  Habits: Flame, Notes: StickyNote,
}

const EVENT_CATS = ['Plan', 'Appointment', 'Social', 'Errand', 'Other']
const EVENT_COLOURS = {
  Plan:        'bg-blue-500/15 text-blue-300 border-blue-500/25',
  Appointment: 'bg-purple-500/15 text-purple-300 border-purple-500/25',
  Social:      'bg-green-500/15 text-green-300 border-green-500/25',
  Errand:      'bg-amber-500/15 text-amber-300 border-amber-500/25',
  Other:       'bg-[#2e3138] text-[#9aa0a6] border-[#3e4148]',
}

const GOAL_CATS = ['School', 'Gym', 'Business', 'Personal']
const GOAL_CAT_COLOUR = {
  School:   'text-blue-400 border-blue-500/30 bg-blue-500/10',
  Gym:      'text-green-400 border-green-500/30 bg-green-500/10',
  Business: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  Personal: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
}

const PRIORITY_STYLE = {
  high:   'text-red-400 border-red-500/30 bg-red-500/10',
  medium: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  low:    'text-[#5a5f66] border-[#2e3138] bg-transparent',
}

// ─────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().split('T')[0] }

function fmtDate(str) {
  if (!str) return ''
  return new Date(str + 'T00:00:00').toLocaleDateString('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short'
  })
}

function addDays(str, n) {
  const d = new Date(str + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate() }
function firstDayOfMonth(y, m) { return ((new Date(y, m, 1).getDay() + 6) % 7) }

// Compute streak for a habit given its log dates (Set of strings)
function computeStreak(logDates) {
  let streak = 0
  let check = new Date(todayStr() + 'T00:00:00')
  while (true) {
    const s = check.toISOString().split('T')[0]
    if (logDates.has(s)) { streak++; check.setDate(check.getDate() - 1) }
    else break
  }
  return streak
}

// Current week Mon–Sun strings
function thisWeekDays() {
  const d = new Date(todayStr() + 'T00:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d); x.setDate(d.getDate() + i)
    return x.toISOString().split('T')[0]
  })
}

// ─────────────────────────────────────────────────────────
//  SHARED UI
// ─────────────────────────────────────────────────────────
const inputCls = "w-full bg-[#13161a] border border-[#2e3138] rounded-lg px-3 py-2 text-[#e8eaed] text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
const labelCls = "block text-[#9aa0a6] text-xs mb-1.5"

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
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

function ProgressBar({ value, colour = 'blue' }) {
  const cols = { blue: 'bg-blue-500', green: 'bg-green-500', amber: 'bg-amber-500', purple: 'bg-purple-500' }
  return (
    <div className="w-full bg-[#13161a] rounded-full h-1.5">
      <div
        className={`h-1.5 rounded-full transition-all ${cols[colour]}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  EVENT FORM (shared add/edit)
// ─────────────────────────────────────────────────────────
function EventForm({ initial, onSave, onClose, prefillDate }) {
  const blank = { title: '', date: prefillDate || todayStr(), start_time: '', end_time: '', category: 'Plan', notes: '' }
  const [form, setForm] = useState(initial || blank)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <Modal title={initial ? 'Edit Event' : 'Add Event'} onClose={onClose}>
      <FormRow label="Title">
        <input className={inputCls} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Haircut" autoFocus />
      </FormRow>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div><label className={labelCls}>Date</label>
          <input className={inputCls} type="date" value={form.date} onChange={e => set('date', e.target.value)} /></div>
        <div><label className={labelCls}>Category</label>
          <select className={inputCls} value={form.category} onChange={e => set('category', e.target.value)}>
            {EVENT_CATS.map(c => <option key={c}>{c}</option>)}
          </select></div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div><label className={labelCls}>Start time</label>
          <input className={inputCls} type="time" value={form.start_time} onChange={e => set('start_time', e.target.value)} /></div>
        <div><label className={labelCls}>End time</label>
          <input className={inputCls} type="time" value={form.end_time} onChange={e => set('end_time', e.target.value)} /></div>
      </div>
      <FormRow label="Notes">
        <textarea className={`${inputCls} resize-none h-20`} value={form.notes} onChange={e => set('notes', e.target.value)} />
      </FormRow>
      <SaveBtn onClick={() => { if (form.title.trim()) onSave(form) }} />
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────
//  DASHBOARD TAB
// ─────────────────────────────────────────────────────────
function DashboardTab({ events, goals, habits, logs, notes, onAddEvent, onAddNote }) {
  const today = todayStr()
  const next7 = addDays(today, 7)

  const todayEvents    = events.filter(e => e.date === today)
  const upcomingEvents = events.filter(e => e.date > today && e.date <= next7)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)

  const activeGoals = goals.filter(g => g.status === 'active').slice(0, 4)

  const weekDays = thisWeekDays()
  const habitsWithStreak = habits.map(h => {
    const hLogs = new Set(logs.filter(l => l.habit_id === h.id).map(l => l.date))
    const weekDone = weekDays.filter(d => hLogs.has(d)).length
    return { ...h, streak: computeStreak(hLogs), weekDone }
  }).filter(h => h.streak > 0 || h.weekDone > 0).slice(0, 4)

  const urgentNotes = notes.filter(n => !n.done && n.priority === 'high').slice(0, 3)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        {/* Today */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Today</p>
            <button onClick={onAddEvent} className="text-[#5a5f66] hover:text-[#9aa0a6]"><Plus size={14} /></button>
          </div>
          {todayEvents.length === 0 ? (
            <p className="text-[#3e4148] text-sm">Nothing on today</p>
          ) : (
            <div className="space-y-1.5">
              {todayEvents.map(e => (
                <div key={e.id} className={`text-xs px-2 py-1.5 rounded-lg border ${EVENT_COLOURS[e.category]}`}>
                  <p className="font-medium">{e.title}</p>
                  {e.start_time && <p className="opacity-70 mt-0.5">{e.start_time}{e.end_time ? ` – ${e.end_time}` : ''}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Coming up</p>
          {upcomingEvents.length === 0 ? (
            <p className="text-[#3e4148] text-sm">Nothing this week</p>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.map(e => (
                <div key={e.id} className="flex items-start gap-2">
                  <span className="text-[#5a5f66] text-xs font-mono shrink-0 mt-0.5 w-16">{fmtDate(e.date).split(',')[0]}</span>
                  <p className="text-[#e8eaed] text-sm leading-tight">{e.title}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Urgent notes */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Don't forget</p>
            <button onClick={onAddNote} className="text-[#5a5f66] hover:text-[#9aa0a6]"><Plus size={14} /></button>
          </div>
          {urgentNotes.length === 0 ? (
            <p className="text-[#3e4148] text-sm">All clear</p>
          ) : (
            <div className="space-y-2">
              {urgentNotes.map(n => (
                <div key={n.id} className="flex items-start gap-2">
                  <AlertCircle size={13} className="text-red-400 shrink-0 mt-0.5" />
                  <p className="text-[#e8eaed] text-sm leading-tight">{n.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Goals */}
      {activeGoals.length > 0 && (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Active goals</p>
          <div className="grid grid-cols-2 gap-3">
            {activeGoals.map(g => (
              <div key={g.id}>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[#e8eaed] text-sm font-medium truncate pr-2">{g.title}</p>
                  <span className="text-[#5a5f66] text-xs shrink-0">{g.progress}%</span>
                </div>
                <ProgressBar value={g.progress} colour={
                  g.category === 'School' ? 'blue' : g.category === 'Gym' ? 'green' :
                  g.category === 'Business' ? 'amber' : 'purple'
                } />
                {g.next_step && <p className="text-[#3e4148] text-xs mt-1">→ {g.next_step}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Habit streaks */}
      {habitsWithStreak.length > 0 && (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Habit streaks</p>
          <div className="flex gap-6 flex-wrap">
            {habitsWithStreak.map(h => (
              <div key={h.id} className="flex items-center gap-2">
                {h.emoji && <span>{h.emoji}</span>}
                <span className="text-[#e8eaed] text-sm">{h.name}</span>
                <span className="text-orange-400 font-bold text-sm">{h.streak}🔥</span>
                <span className="text-[#5a5f66] text-xs">{h.weekDone}/{h.target_per_week} this week</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  CALENDAR TAB
// ─────────────────────────────────────────────────────────
function CalendarTab({ events, onRefresh }) {
  const now = new Date()
  const [year,      setYear]      = useState(now.getFullYear())
  const [month,     setMonth]     = useState(now.getMonth())
  const [dayModal,  setDayModal]  = useState(null)    // date string
  const [addModal,  setAddModal]  = useState(null)    // date string
  const [editEvent, setEditEvent] = useState(null)

  const today = todayStr()
  const days  = daysInMonth(year, month)
  const start = firstDayOfMonth(year, month)

  const byDate = {}
  events.forEach(e => { byDate[e.date] = byDate[e.date] || []; byDate[e.date].push(e) })

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

  const prev = () => { if (month === 0) { setYear(y => y-1); setMonth(11) } else setMonth(m => m-1) }
  const next = () => { if (month === 11) { setYear(y => y+1); setMonth(0) } else setMonth(m => m+1) }

  const cells = [...Array(start).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]

  const saveEvent = async (form) => {
    if (editEvent) await api.put(`/life/events/${editEvent.id}`, form)
    else await api.post('/life/events', form)
    setAddModal(null); setEditEvent(null)
    onRefresh()
  }

  const deleteEvent = async (id) => {
    await api.delete(`/life/events/${id}`)
    setDayModal(null)
    onRefresh()
  }

  const dayStr = (d) => `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <button onClick={prev} className="p-1 text-[#5a5f66] hover:text-[#9aa0a6]"><ChevronLeft size={16} /></button>
        <h3 className="text-[#e8eaed] font-semibold">{MONTHS[month]} {year}</h3>
        <button onClick={next} className="p-1 text-[#5a5f66] hover:text-[#9aa0a6]"><ChevronRight size={16} /></button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
          <div key={d} className="text-center text-[#5a5f66] text-xs py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`e-${i}`} />
          const ds   = dayStr(d)
          const evts = byDate[ds] || []
          const isToday = ds === today
          return (
            <div
              key={ds}
              onClick={() => setDayModal(ds)}
              className={`min-h-16 rounded-lg border p-1.5 cursor-pointer hover:border-[#3e4148] transition-all ${
                isToday ? 'border-purple-500/40 bg-purple-500/5' : 'border-[#2e3138] bg-[#1e2124]'
              }`}
            >
              <p className={`text-xs mb-1 ${isToday ? 'text-purple-400 font-bold' : 'text-[#5a5f66]'}`}>{d}</p>
              <div className="space-y-0.5">
                {evts.slice(0, 3).map(e => (
                  <p key={e.id} className="text-xs truncate text-[#9aa0a6] leading-tight">{e.title}</p>
                ))}
                {evts.length > 3 && <p className="text-xs text-[#3e4148]">+{evts.length - 3}</p>}
              </div>
            </div>
          )
        })}
      </div>

      {/* Day modal */}
      {dayModal && (
        <Modal title={fmtDate(dayModal)} onClose={() => setDayModal(null)}>
          <div className="space-y-2 mb-4">
            {(byDate[dayModal] || []).map(e => (
              <div key={e.id} className={`rounded-lg border p-3 ${EVENT_COLOURS[e.category]}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-sm">{e.title}</p>
                    {(e.start_time || e.end_time) && (
                      <p className="text-xs opacity-70 mt-0.5 flex items-center gap-1">
                        <Clock size={10} />{e.start_time}{e.end_time ? ` – ${e.end_time}` : ''}
                      </p>
                    )}
                    {e.notes && <p className="text-xs opacity-60 mt-1">{e.notes}</p>}
                  </div>
                  <div className="flex gap-2 ml-2">
                    <button onClick={() => { setEditEvent(e); setDayModal(null); setAddModal(dayModal) }}
                      className="text-xs opacity-50 hover:opacity-100 transition-opacity">Edit</button>
                    <button onClick={() => deleteEvent(e.id)} className="opacity-40 hover:opacity-80"><X size={13} /></button>
                  </div>
                </div>
              </div>
            ))}
            {(byDate[dayModal] || []).length === 0 && (
              <p className="text-[#3e4148] text-sm text-center py-3">Nothing planned</p>
            )}
          </div>
          <button
            onClick={() => { setAddModal(dayModal); setDayModal(null) }}
            className="w-full py-2 text-sm bg-[#22252a] border border-[#2e3138] text-[#9aa0a6] hover:text-[#e8eaed] rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus size={13} /> Add event
          </button>
        </Modal>
      )}

      {addModal && (
        <EventForm
          initial={editEvent}
          prefillDate={addModal}
          onSave={saveEvent}
          onClose={() => { setAddModal(null); setEditEvent(null) }}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  GOALS TAB
// ─────────────────────────────────────────────────────────
function GoalsTab({ goals, onRefresh }) {
  const [catFilter, setCatFilter] = useState('All')
  const [showModal, setShowModal] = useState(false)
  const [editGoal,  setEditGoal]  = useState(null)
  const blank = { title: '', category: 'Personal', deadline: '', progress: 0, why: '', next_step: '', status: 'active' }
  const [form, setForm] = useState(blank)

  const cats = ['All', ...GOAL_CATS]
  const filtered = goals
    .filter(g => catFilter === 'All' || g.category === catFilter)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1
      return b.progress - a.progress
    })

  const openAdd = () => { setForm(blank); setEditGoal(null); setShowModal(true) }
  const openEdit = (g) => {
    setForm({ ...g, deadline: g.deadline || '' })
    setEditGoal(g); setShowModal(true)
  }

  const save = async () => {
    if (!form.title.trim()) return
    const data = { ...form, progress: Number(form.progress) || 0, deadline: form.deadline || null }
    if (editGoal) await api.put(`/life/goals/${editGoal.id}`, data)
    else await api.post('/life/goals', data)
    setShowModal(false)
    onRefresh()
  }

  const deleteGoal = async (id) => {
    await api.delete(`/life/goals/${id}`)
    onRefresh()
  }

  const setProgress = async (g, val) => {
    await api.put(`/life/goals/${g.id}`, { ...g, progress: val, deadline: g.deadline || null })
    onRefresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {cats.map(c => (
            <button
              key={c}
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                catFilter === c ? 'bg-[#2e3138] text-[#e8eaed]' : 'text-[#5a5f66] hover:text-[#9aa0a6]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-2 rounded-lg transition-colors">
          <Plus size={14} /> Add goal
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-[#3e4148] text-sm text-center py-12">No goals yet</p>
      ) : (
        <div className="space-y-3">
          {filtered.map(g => {
            const catCol = GOAL_CAT_COLOUR[g.category] || GOAL_CAT_COLOUR.Personal
            const progCol = g.category === 'School' ? 'blue' : g.category === 'Gym' ? 'green' :
              g.category === 'Business' ? 'amber' : 'purple'
            return (
              <div
                key={g.id}
                className={`bg-[#1e2124] border border-[#2e3138] rounded-xl p-4 ${g.status !== 'active' ? 'opacity-50' : ''}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[#e8eaed] font-semibold text-sm">{g.title}</h3>
                      <span className={`text-xs px-1.5 py-0.5 rounded border ${catCol}`}>{g.category}</span>
                      {g.status !== 'active' && (
                        <span className="text-xs text-[#5a5f66] border border-[#2e3138] px-1.5 py-0.5 rounded">{g.status}</span>
                      )}
                    </div>
                    {g.deadline && (
                      <p className="text-[#5a5f66] text-xs mt-0.5 flex items-center gap-1">
                        <Clock size={10} /> By {fmtDate(g.deadline)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-3 shrink-0">
                    <span className="text-[#9aa0a6] text-sm font-bold">{g.progress}%</span>
                    <button onClick={() => openEdit(g)} className="text-[#5a5f66] hover:text-[#9aa0a6] text-xs">Edit</button>
                    <button onClick={() => deleteGoal(g.id)} className="text-[#3e4148] hover:text-red-400 transition-colors">
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <ProgressBar value={g.progress} colour={progCol} />

                {/* Quick progress nudge */}
                <div className="flex gap-1 mt-2">
                  {[0, 25, 50, 75, 100].map(p => (
                    <button
                      key={p}
                      onClick={() => setProgress(g, p)}
                      className={`flex-1 py-1 rounded text-xs transition-colors border ${
                        g.progress === p ? 'bg-[#2e3138] text-[#e8eaed] border-[#3e4148]' : 'text-[#3e4148] border-[#2e3138] hover:text-[#5a5f66]'
                      }`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>

                <div className="flex gap-4 mt-2.5">
                  {g.why && <p className="text-[#5a5f66] text-xs flex-1">Why: {g.why}</p>}
                  {g.next_step && (
                    <p className="text-[#9aa0a6] text-xs flex-1">→ {g.next_step}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <Modal title={editGoal ? 'Edit Goal' : 'Add Goal'} onClose={() => setShowModal(false)}>
          <FormRow label="Title">
            <input className={inputCls} value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} placeholder="e.g. Get strong result in Methods" autoFocus />
          </FormRow>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div><label className={labelCls}>Category</label>
              <select className={inputCls} value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
                {GOAL_CATS.map(c => <option key={c}>{c}</option>)}
              </select></div>
            <div><label className={labelCls}>Deadline</label>
              <input className={inputCls} type="date" value={form.deadline} onChange={e => setForm(f => ({...f, deadline: e.target.value}))} /></div>
          </div>
          <FormRow label={`Progress: ${form.progress}%`}>
            <input className={inputCls} type="range" min="0" max="100" step="5" value={form.progress}
              onChange={e => setForm(f => ({...f, progress: +e.target.value}))} />
          </FormRow>
          <FormRow label="Why it matters">
            <input className={inputCls} value={form.why} onChange={e => setForm(f => ({...f, why: e.target.value}))} placeholder="e.g. Needed for uni preference" />
          </FormRow>
          <FormRow label="Next step">
            <input className={inputCls} value={form.next_step} onChange={e => setForm(f => ({...f, next_step: e.target.value}))} placeholder="e.g. Do 2 practice exams" />
          </FormRow>
          <FormRow label="Status">
            <select className={inputCls} value={form.status} onChange={e => setForm(f => ({...f, status: e.target.value}))}>
              {['active','completed','paused'].map(s => <option key={s}>{s}</option>)}
            </select>
          </FormRow>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  HABITS TAB
// ─────────────────────────────────────────────────────────
function HabitsTab({ habits, logs, onRefresh }) {
  const [showAdd, setShowAdd] = useState(false)
  const [form,    setForm]    = useState({ name: '', target_per_week: 7, emoji: '' })

  const weekDays = thisWeekDays()
  const today    = todayStr()

  const DAY_LABELS = ['M','T','W','T','F','S','S']

  const logSet = new Set(logs.map(l => `${l.habit_id}-${l.date}`))

  const toggle = async (habitId, dateStr) => {
    await api.post(`/life/habits/${habitId}/log`, { date: dateStr })
    onRefresh()
  }

  const save = async () => {
    if (!form.name.trim()) return
    await api.post('/life/habits', form)
    setShowAdd(false)
    setForm({ name: '', target_per_week: 7, emoji: '' })
    onRefresh()
  }

  const deleteHabit = async (id) => {
    await api.delete(`/life/habits/${id}`)
    onRefresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-2 rounded-lg transition-colors">
          <Plus size={14} /> Add habit
        </button>
      </div>

      {habits.length === 0 ? (
        <p className="text-[#3e4148] text-sm text-center py-12">No habits tracked yet</p>
      ) : (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
          {/* Header row — day labels */}
          <div className="flex items-center gap-3 px-4 py-2 border-b border-[#2e3138]">
            <div className="flex-1" />
            <div className="flex gap-1">
              {weekDays.map((d, i) => (
                <div key={d} className={`w-8 text-center text-xs ${d === today ? 'text-purple-400 font-bold' : 'text-[#3e4148]'}`}>
                  {DAY_LABELS[i]}
                </div>
              ))}
            </div>
            <div className="w-20 text-right text-[#3e4148] text-xs">streak</div>
            <div className="w-4" />
          </div>

          {habits.map((h, idx) => {
            const hLogs = new Set(logs.filter(l => l.habit_id === h.id).map(l => l.date))
            const streak   = computeStreak(hLogs)
            const weekDone = weekDays.filter(d => hLogs.has(d)).length

            return (
              <div key={h.id} className={`flex items-center gap-3 px-4 py-3 hover:bg-[#22252a] transition-colors ${idx > 0 ? 'border-t border-[#2e3138]' : ''}`}>
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  {h.emoji && <span className="text-base">{h.emoji}</span>}
                  <div className="min-w-0">
                    <p className="text-[#e8eaed] text-sm font-medium truncate">{h.name}</p>
                    <p className="text-[#3e4148] text-xs">{weekDone}/{h.target_per_week} this week</p>
                  </div>
                </div>

                {/* Week tick grid */}
                <div className="flex gap-1">
                  {weekDays.map(d => {
                    const done    = hLogs.has(d)
                    const isFuture = d > today
                    return (
                      <button
                        key={d}
                        onClick={() => !isFuture && toggle(h.id, d)}
                        disabled={isFuture}
                        className={`w-8 h-8 rounded-lg border text-xs font-bold transition-all ${
                          done
                            ? 'bg-green-500/20 border-green-500/40 text-green-400'
                            : isFuture
                              ? 'border-[#1e2124] text-transparent'
                              : 'border-[#2e3138] text-[#3e4148] hover:border-[#3e4148] hover:text-[#5a5f66]'
                        }`}
                      >
                        {done ? '✓' : '·'}
                      </button>
                    )
                  })}
                </div>

                <div className="w-20 text-right">
                  {streak > 0 ? (
                    <span className="text-orange-400 font-bold text-sm">{streak} 🔥</span>
                  ) : (
                    <span className="text-[#3e4148] text-sm">—</span>
                  )}
                </div>

                <button onClick={() => deleteHabit(h.id)} className="text-[#3e4148] hover:text-red-400 transition-colors w-4">
                  <X size={13} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {showAdd && (
        <Modal title="Add Habit" onClose={() => setShowAdd(false)}>
          <FormRow label="Habit name">
            <input className={inputCls} value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="e.g. Go to gym" autoFocus />
          </FormRow>
          <FormRow label="Emoji (optional)">
            <input className={inputCls} value={form.emoji} onChange={e => setForm(f => ({...f, emoji: e.target.value}))} placeholder="e.g. 💪" />
          </FormRow>
          <FormRow label={`Target: ${form.target_per_week}x per week`}>
            <input className={inputCls} type="range" min="1" max="7"
              value={form.target_per_week} onChange={e => setForm(f => ({...f, target_per_week: +e.target.value}))} />
          </FormRow>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  NOTES TAB
// ─────────────────────────────────────────────────────────
function NotesTab({ notes, onRefresh }) {
  const [showAdd,   setShowAdd]   = useState(false)
  const [showDone,  setShowDone]  = useState(false)
  const [form,      setForm]      = useState({ text: '', priority: 'medium', due_date: '', done: false })

  const active = notes.filter(n => !n.done)
  const done   = notes.filter(n =>  n.done)

  const priorityOrder = { high: 0, medium: 1, low: 2 }
  const sorted = [...active].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])

  const save = async () => {
    if (!form.text.trim()) return
    await api.post('/life/notes', { ...form, due_date: form.due_date || null })
    setShowAdd(false)
    setForm({ text: '', priority: 'medium', due_date: '', done: false })
    onRefresh()
  }

  const toggle = async (n) => {
    await api.put(`/life/notes/${n.id}`, { ...n, done: !n.done, due_date: n.due_date || null })
    onRefresh()
  }

  const remove = async (id) => {
    await api.delete(`/life/notes/${id}`)
    onRefresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[#5a5f66] text-sm">{active.length} active · {done.length} done</p>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-2 rounded-lg transition-colors">
          <Plus size={14} /> Add note
        </button>
      </div>

      {sorted.length === 0 && !done.length ? (
        <p className="text-[#3e4148] text-sm text-center py-12">No notes — add something you don't want to forget</p>
      ) : (
        <div className="space-y-2">
          {sorted.map(n => (
            <div key={n.id} className="flex items-start gap-3 bg-[#1e2124] border border-[#2e3138] rounded-xl px-4 py-3 group hover:border-[#3e4148] transition-colors">
              <button onClick={() => toggle(n)} className="mt-0.5 shrink-0">
                <CheckSquare size={15} className="text-[#3e4148] hover:text-green-400 transition-colors" />
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-[#e8eaed] text-sm leading-relaxed">{n.text}</p>
                {n.due_date && (
                  <p className="text-[#5a5f66] text-xs mt-0.5 flex items-center gap-1">
                    <Clock size={10} /> By {fmtDate(n.due_date)}
                  </p>
                )}
              </div>
              <span className={`text-xs px-1.5 py-0.5 rounded border shrink-0 ${PRIORITY_STYLE[n.priority]}`}>
                {n.priority}
              </span>
              <button onClick={() => remove(n.id)} className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity shrink-0">
                <X size={13} className="text-[#9aa0a6]" />
              </button>
            </div>
          ))}

          {done.length > 0 && (
            <div>
              <button
                onClick={() => setShowDone(s => !s)}
                className="text-[#3e4148] hover:text-[#5a5f66] text-xs px-2 py-1 transition-colors"
              >
                {showDone ? '▼' : '▶'} {done.length} completed
              </button>
              {showDone && (
                <div className="space-y-1.5 mt-1.5">
                  {done.map(n => (
                    <div key={n.id} className="flex items-center gap-3 px-4 py-2 rounded-xl border border-[#2e3138] group opacity-50">
                      <button onClick={() => toggle(n)} className="shrink-0">
                        <CheckSquare size={15} className="text-green-500" />
                      </button>
                      <p className="flex-1 text-[#5a5f66] text-sm line-through">{n.text}</p>
                      <button onClick={() => remove(n.id)} className="opacity-0 group-hover:opacity-60 transition-opacity">
                        <X size={13} className="text-[#9aa0a6]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showAdd && (
        <Modal title="Add Note / Reminder" onClose={() => setShowAdd(false)}>
          <FormRow label="Note">
            <textarea className={`${inputCls} resize-none h-24`} value={form.text}
              onChange={e => setForm(f => ({...f, text: e.target.value}))}
              placeholder="e.g. Call client tomorrow" autoFocus />
          </FormRow>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div><label className={labelCls}>Priority</label>
              <select className={inputCls} value={form.priority} onChange={e => setForm(f => ({...f, priority: e.target.value}))}>
                {['high','medium','low'].map(p => <option key={p}>{p}</option>)}
              </select></div>
            <div><label className={labelCls}>Due date (optional)</label>
              <input className={inputCls} type="date" value={form.due_date} onChange={e => setForm(f => ({...f, due_date: e.target.value}))} /></div>
          </div>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  LIFE PAGE
// ─────────────────────────────────────────────────────────
export default function Life() {
  const [tab,    setTab]    = useState('Dashboard')
  const [events, setEvents] = useState([])
  const [goals,  setGoals]  = useState([])
  const [habits, setHabits] = useState([])
  const [logs,   setLogs]   = useState([])
  const [notes,  setNotes]  = useState([])

  const [quickAddEvent, setQuickAddEvent] = useState(false)
  const [quickAddNote,  setQuickAddNote]  = useState(false)

  const loadEvents = useCallback(() => api.get('/life/events').then(setEvents), [])
  const loadGoals  = useCallback(() => api.get('/life/goals').then(setGoals),  [])
  const loadHabits = useCallback(() => Promise.all([
    api.get('/life/habits').then(setHabits),
    api.get('/life/habits/logs').then(setLogs),
  ]), [])
  const loadNotes  = useCallback(() => api.get('/life/notes').then(setNotes),  [])

  const loadAll = useCallback(() =>
    Promise.all([loadEvents(), loadGoals(), loadHabits(), loadNotes()]),
    [loadEvents, loadGoals, loadHabits, loadNotes]
  )

  useEffect(() => { loadAll() }, [loadAll])

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="mb-3 shrink-0">
        <h2 className="text-xl font-bold text-[#e8eaed]">Life</h2>
        <p className="text-[#5a5f66] text-xs mt-0.5">
          {new Date().toLocaleDateString('en-AU', { weekday:'long', day:'numeric', month:'long' })}
        </p>
      </div>

      <GoalPanel section="life" />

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
      </div>

      <div className="flex-1 pb-8">
        {tab === 'Dashboard' && (
          <DashboardTab
            events={events} goals={goals} habits={habits} logs={logs} notes={notes}
            onAddEvent={() => setQuickAddEvent(true)}
            onAddNote={() => setQuickAddNote(true)}
          />
        )}
        {tab === 'Calendar' && <CalendarTab events={events} onRefresh={loadEvents} />}
        {tab === 'Goals'    && <GoalsTab    goals={goals}   onRefresh={loadGoals}  />}
        {tab === 'Habits'   && <HabitsTab   habits={habits} logs={logs} onRefresh={loadHabits} />}
        {tab === 'Notes'    && <NotesTab    notes={notes}   onRefresh={loadNotes}  />}
      </div>

      {/* Quick-add from dashboard */}
      {quickAddEvent && (
        <EventForm
          prefillDate={todayStr()}
          onSave={async (form) => { await api.post('/life/events', form); setQuickAddEvent(false); loadEvents() }}
          onClose={() => setQuickAddEvent(false)}
        />
      )}
      {quickAddNote && (
        <Modal title="Add Note" onClose={() => setQuickAddNote(false)}>
          <QuickNoteForm onSave={async (data) => { await api.post('/life/notes', data); setQuickAddNote(false); loadNotes() }} />
        </Modal>
      )}
    </div>
  )
}

// Tiny inline form for quick-add note from dashboard
function QuickNoteForm({ onSave }) {
  const [text, setText] = useState('')
  const [priority, setPriority] = useState('medium')
  return (
    <>
      <div className="mb-4">
        <label className={labelCls}>Note</label>
        <textarea className={`${inputCls} resize-none h-20`} value={text} onChange={e => setText(e.target.value)} autoFocus placeholder="What don't you want to forget?" />
      </div>
      <div className="mb-4">
        <label className={labelCls}>Priority</label>
        <select className={inputCls} value={priority} onChange={e => setPriority(e.target.value)}>
          {['high','medium','low'].map(p => <option key={p}>{p}</option>)}
        </select>
      </div>
      <button onClick={() => { if (text.trim()) onSave({ text, priority, due_date: null, done: false }) }}
        className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg transition-colors">
        Save
      </button>
    </>
  )
}
