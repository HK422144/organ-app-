import { useState, useEffect, useCallback } from 'react'
import {
  ChevronLeft, ChevronRight, Plus, X,
  Clock, AlertTriangle, BookOpen, Bell
} from 'lucide-react'
import { api } from '../lib/api'
import GoalPanel from '../components/GoalPanel'

// ─────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────
const DAY_NAMES  = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const TYPE_STYLES = {
  Exam:       'bg-red-500/20 text-red-300 border-red-500/30',
  Final:      'bg-purple-500/20 text-purple-300 border-purple-500/30',
  Draft:      'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Assignment: 'bg-green-500/20 text-green-300 border-green-500/30',
}

// ─────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────
// JS getDay(): 0=Sun … 6=Sat  →  we want 0=Mon … 6=Sun
function jsDayToIndex(d) { return (d.getDay() + 6) % 7 }

// ── Two-week cycle ────────────────────────────────────────
// Returns the Monday of the given date's calendar week
function getMonday(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - jsDayToIndex(d))
  return d
}

// Returns (or initialises) a stored "Week A Monday" reference date
function getWeekARef() {
  const s = localStorage.getItem('week_a_monday')
  if (s) return new Date(s)
  const mon = getMonday(new Date())
  localStorage.setItem('week_a_monday', mon.toISOString().split('T')[0])
  return mon
}

// Shifts the Week A reference by ±7 days (flips which weeks are A/B)
function shiftWeekARef() {
  const ref = getWeekARef()
  ref.setDate(ref.getDate() + 7)
  localStorage.setItem('week_a_monday', ref.toISOString().split('T')[0])
}

// Returns 'A' or 'B' for any given date
function getWeekType(date) {
  const ref   = getWeekARef()
  const mon   = getMonday(date)
  const weeks = Math.round((mon - ref) / 604800000) // ms in 7 days
  return (((weeks % 2) + 2) % 2) === 0 ? 'A' : 'B'
}

// Next school date (Mon–Fri), skipping weekends
function nextSchoolDate(date) {
  const d = new Date(date)
  d.setDate(d.getDate() + 1)
  const day = d.getDay()
  if (day === 6) d.setDate(d.getDate() + 2) // Sat → Mon
  if (day === 0) d.setDate(d.getDate() + 1) // Sun → Mon
  return d
}

// Previous school date (Mon–Fri), skipping weekends
function prevSchoolDate(date) {
  const d = new Date(date)
  d.setDate(d.getDate() - 1)
  const day = d.getDay()
  if (day === 0) d.setDate(d.getDate() - 2) // Sun → Fri
  if (day === 6) d.setDate(d.getDate() - 1) // Sat → Fri
  return d
}

// Today's school date (if weekend, jump to next Monday)
function todaySchoolDate() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  if (day === 0) d.setDate(d.getDate() + 1) // Sun → Mon
  if (day === 6) d.setDate(d.getDate() + 2) // Sat → Mon
  return d
}

function formatCountdown(dueDatetime) {
  const diff = new Date(dueDatetime) - new Date()
  if (diff <= 0) return { text: 'Overdue', level: 'overdue' }

  const totalSec = Math.floor(diff / 1000)
  const mins  = Math.floor(totalSec / 60)
  const hours = Math.floor(mins / 60)
  const days  = Math.floor(hours / 24)

  const rMins  = mins  % 60
  const rHours = hours % 24

  let text, level
  if (days > 7)     { text = `${days} days remaining`;               level = 'safe'    }
  else if (days > 2){ text = `${days} days remaining`;               level = 'warning' }
  else if (days > 0){ text = `${days}d ${rHours}h remaining`;        level = 'urgent'  }
  else if (hours > 0){ text = `${rHours}h ${rMins}m remaining`;      level = 'critical'}
  else               { text = `${mins}m ${totalSec % 60}s remaining`; level = 'critical'}

  return { text, level }
}

const LEVEL_COLOURS = {
  safe:     'text-blue-400  border-blue-500/20  bg-blue-500/5',
  warning:  'text-yellow-400 border-yellow-500/20 bg-yellow-500/5',
  urgent:   'text-orange-400 border-orange-500/20 bg-orange-500/5',
  critical: 'text-red-400   border-red-500/20   bg-red-500/5',
  overdue:  'text-red-500   border-red-600/30   bg-red-600/10',
}

// ─────────────────────────────────────────────────────────
//  SHARED UI
// ─────────────────────────────────────────────────────────
function Panel({ title, icon: Icon, action, children, className = '' }) {
  return (
    <div className={`bg-[#1e2124] border border-[#2e3138] rounded-xl flex flex-col overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3138]">
        <div className="flex items-center gap-2">
          <Icon size={15} className="text-[#5a5f66]" />
          <span className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">{title}</span>
        </div>
        {action}
      </div>
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e3138]">
          <h3 className="text-[#e8eaed] font-semibold text-sm">{title}</h3>
          <button onClick={onClose} className="text-[#5a5f66] hover:text-[#9aa0a6] transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

const inputCls = "w-full bg-[#13161a] border border-[#2e3138] rounded-lg px-3 py-2 text-[#e8eaed] text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
const labelCls = "block text-[#9aa0a6] text-xs mb-1.5"

function FormRow({ label, children }) {
  return (
    <div className="mb-4">
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  )
}

function SaveBtn({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg transition-colors"
    >
      Save
    </button>
  )
}

function AddBtn({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 text-[#5a5f66] hover:text-[#9aa0a6] transition-colors px-2 py-1 rounded"
    >
      <Plus size={14} />
    </button>
  )
}

// ─────────────────────────────────────────────────────────
//  DEADLINES PANEL
// ─────────────────────────────────────────────────────────
function DeadlinesPanel() {
  const [deadlines, setDeadlines] = useState([])
  const [showModal, setShowModal]  = useState(false)
  const [tick, setTick]            = useState(0)
  const [form, setForm]            = useState({ title:'', subject:'', type_label:'Exam', due_datetime:'' })

  const load = useCallback(() => api.get('/school/deadlines').then(setDeadlines), [])
  useEffect(() => { load() }, [load])

  // Live countdown — update every 10s
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 10000)
    return () => clearInterval(id)
  }, [])

  const save = async () => {
    if (!form.title || !form.due_datetime) return
    await api.post('/school/deadlines', { ...form, due_datetime: new Date(form.due_datetime).toISOString() })
    setShowModal(false)
    setForm({ title:'', subject:'', type_label:'Exam', due_datetime:'' })
    load()
  }

  const remove = async (id) => {
    await api.delete(`/school/deadlines/${id}`)
    load()
  }

  return (
    <>
      <Panel
        title="Deadlines"
        icon={AlertTriangle}
        action={<AddBtn onClick={() => setShowModal(true)} />}
        className="h-full"
      >
        {deadlines.length === 0 ? (
          <p className="text-[#3e4148] text-sm text-center py-8">No deadlines yet</p>
        ) : (
          <div className="p-3 space-y-2">
            {deadlines.map(d => {
              const { text, level } = formatCountdown(d.due_datetime)
              const colCls = LEVEL_COLOURS[level]
              return (
                <div
                  key={d.id}
                  className={`rounded-lg border p-3 ${colCls} ${level === 'overdue' ? 'animate-pulse' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[#e8eaed] text-sm font-medium truncate">{d.title}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${TYPE_STYLES[d.type_label] || 'bg-slate-500/20 text-slate-300 border-slate-500/30'}`}>
                          {d.type_label}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5 opacity-70">{d.subject}</p>
                      <div className="flex items-center gap-1 mt-1.5">
                        <Clock size={11} />
                        <span className="text-xs font-mono">{text}</span>
                      </div>
                    </div>
                    <button onClick={() => remove(d.id)} className="opacity-40 hover:opacity-80 transition-opacity mt-0.5">
                      <X size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Panel>

      {showModal && (
        <Modal title="Add Deadline" onClose={() => setShowModal(false)}>
          <FormRow label="Title">
            <input className={inputCls} value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g. Methods IA Final Draft" />
          </FormRow>
          <FormRow label="Subject">
            <input className={inputCls} value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g. Mathematics Methods" />
          </FormRow>
          <FormRow label="Type">
            <select className={inputCls} value={form.type_label} onChange={e => setForm({...form, type_label: e.target.value})}>
              {['Exam','Draft','Final','Assignment'].map(t => <option key={t}>{t}</option>)}
            </select>
          </FormRow>
          <FormRow label="Due date & time">
            <input className={inputCls} type="datetime-local" value={form.due_datetime} onChange={e => setForm({...form, due_datetime: e.target.value})} />
          </FormRow>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────
//  TIMETABLE PANEL
// ─────────────────────────────────────────────────────────
function TimetablePanel({ viewDate, setViewDate }) {
  const [entries,   setEntries]   = useState([])
  const [showModal, setShowModal] = useState(false)
  const [weekFlip,  setWeekFlip]  = useState(0) // incremented to force week recalc
  const [form, setForm] = useState({
    week:'A', day_of_week:0, period:1,
    subject:'', start_time:'', end_time:'', room:'', notes:''
  })

  const load = useCallback(() => api.get('/school/timetable').then(setEntries), [])
  useEffect(() => { load() }, [load])

  // Derive week from the actual calendar date + stored reference
  const week     = getWeekType(viewDate)      // recalcs when weekFlip changes too
  const dayIndex = jsDayToIndex(viewDate)
  const dayName  = DAY_NAMES[dayIndex]

  const todayDate  = todaySchoolDate()
  const isToday    = viewDate.toDateString() === todayDate.toDateString()

  const dayEntries = entries
    .filter(e => e.week === week && e.day_of_week === dayIndex)
    .sort((a, b) => a.period - b.period)

  const goBack = () => setViewDate(todaySchoolDate())

  const flipWeekRef = () => {
    shiftWeekARef()
    setWeekFlip(n => n + 1) // force re-render so week re-derives
  }

  const save = async () => {
    if (!form.subject || !form.start_time) return
    await api.post('/school/timetable', form)
    setShowModal(false)
    setForm({ week:'A', day_of_week:0, period:1, subject:'', start_time:'', end_time:'', room:'', notes:'' })
    load()
  }

  const remove = async (id) => {
    await api.delete(`/school/timetable/${id}`)
    load()
  }

  return (
    <>
      <Panel
        icon={BookOpen}
        title={`Week ${week} — ${dayName}${isToday ? ' (Today)' : ''}`}
        action={
          <div className="flex items-center gap-2">

            {/* Back to Today */}
            {!isToday && (
              <button
                onClick={goBack}
                className="text-[#5a5f66] hover:text-blue-400 text-xs px-2 py-1 rounded border border-[#2e3138] hover:border-blue-500/40 transition-all"
              >
                Today
              </button>
            )}

            {/* Wrong week? flip A↔B */}
            <button
              onClick={flipWeekRef}
              title="Tap if this week is showing the wrong week type"
              className="text-[#3e4148] hover:text-[#9aa0a6] text-xs px-2 py-1 rounded border border-[#2e3138] transition-all"
            >
              Week {week === 'A' ? 'B' : 'A'}?
            </button>

            {/* Day navigation */}
            <button
              onClick={() => setViewDate(prevSchoolDate(viewDate))}
              className="p-1 text-[#5a5f66] hover:text-[#9aa0a6] transition-colors rounded"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              onClick={() => setViewDate(nextSchoolDate(viewDate))}
              className="p-1 text-[#5a5f66] hover:text-[#9aa0a6] transition-colors rounded"
            >
              <ChevronRight size={15} />
            </button>

            <AddBtn onClick={() => setShowModal(true)} />
          </div>
        }
      >
        {dayEntries.length === 0 ? (
          <p className="text-[#3e4148] text-sm text-center py-8">
            No classes for Week {week} — {dayName}
          </p>
        ) : (
          <div className="divide-y divide-[#2e3138]">
            {dayEntries.map(e => (
              <div key={e.id} className="flex items-center gap-4 px-4 py-3 hover:bg-[#22252a] transition-colors group">
                <div className="text-[#5a5f66] text-xs font-mono w-24 shrink-0">
                  {e.start_time}{e.end_time ? ` – ${e.end_time}` : ''}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[#e8eaed] text-sm font-medium">{e.subject}</p>
                  {(e.room || e.notes) && (
                    <p className="text-[#5a5f66] text-xs mt-0.5">{[e.room, e.notes].filter(Boolean).join(' · ')}</p>
                  )}
                </div>
                <span className="text-[#3e4148] text-xs">P{e.period}</span>
                <button onClick={() => remove(e.id)} className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity">
                  <X size={13} className="text-[#9aa0a6]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {showModal && (
        <Modal title="Add Class" onClose={() => setShowModal(false)}>
          <FormRow label="Week">
            <div className="flex gap-2">
              {['A','B'].map(w => (
                <button
                  key={w}
                  onClick={() => setForm({...form, week: w})}
                  className={`flex-1 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                    form.week === w
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'border-[#2e3138] text-[#5a5f66] hover:text-[#9aa0a6]'
                  }`}
                >
                  Week {w}
                </button>
              ))}
            </div>
          </FormRow>
          <FormRow label="Day">
            <select className={inputCls} value={form.day_of_week} onChange={e => setForm({...form, day_of_week: +e.target.value})}>
              {DAY_NAMES.slice(0,5).map((d,i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </FormRow>
          <FormRow label="Subject">
            <input className={inputCls} value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g. Mathematics Methods" />
          </FormRow>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className={labelCls}>Start time</label>
              <input className={inputCls} type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})} />
            </div>
            <div>
              <label className={labelCls}>End time</label>
              <input className={inputCls} type="time" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})} />
            </div>
          </div>
          <FormRow label="Period number">
            <input className={inputCls} type="number" min="1" max="8" value={form.period} onChange={e => setForm({...form, period: +e.target.value})} />
          </FormRow>
          <FormRow label="Room (optional)">
            <input className={inputCls} value={form.room} onChange={e => setForm({...form, room: e.target.value})} placeholder="e.g. Room 23" />
          </FormRow>
          <FormRow label="Notes (optional)">
            <input className={inputCls} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="e.g. Bring textbook" />
          </FormRow>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────
//  STUDY PANEL
// ─────────────────────────────────────────────────────────
function StudyPanel({ viewDate }) {
  const [sessions, setSessions] = useState([])
  const [showModal, setShowModal] = useState(false)
  const dateStr = viewDate.toISOString().split('T')[0]
  const [form, setForm] = useState({ date: dateStr, start_time:'', end_time:'', subject:'', topic:'' })

  const load = useCallback(() => api.get('/school/study-sessions').then(setSessions), [])
  useEffect(() => { load() }, [load])

  const todaySessions = sessions
    .filter(s => s.date === dateStr)
    .sort((a,b) => a.start_time.localeCompare(b.start_time))

  const save = async () => {
    if (!form.subject || !form.start_time) return
    await api.post('/school/study-sessions', { ...form, date: dateStr })
    setShowModal(false)
    setForm({ date: dateStr, start_time:'', end_time:'', subject:'', topic:'' })
    load()
  }

  const remove = async (id) => {
    await api.delete(`/school/study-sessions/${id}`)
    load()
  }

  return (
    <>
      <Panel
        title="Study & Schedule"
        icon={Clock}
        action={<AddBtn onClick={() => setShowModal(true)} />}
      >
        {todaySessions.length === 0 ? (
          <p className="text-[#3e4148] text-sm text-center py-6">Nothing scheduled</p>
        ) : (
          <div className="divide-y divide-[#2e3138]">
            {todaySessions.map(s => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#22252a] transition-colors group">
                <span className="text-[#5a5f66] text-xs font-mono shrink-0 w-24">
                  {s.start_time}{s.end_time ? `–${s.end_time}` : ''}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[#e8eaed] text-sm">{s.subject}</p>
                  {s.topic && <p className="text-[#5a5f66] text-xs">{s.topic}</p>}
                </div>
                <button onClick={() => remove(s.id)} className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity">
                  <X size={13} className="text-[#9aa0a6]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {showModal && (
        <Modal title="Add Study Session" onClose={() => setShowModal(false)}>
          <FormRow label="Subject / Activity">
            <input className={inputCls} value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="e.g. Methods — Tutoring" />
          </FormRow>
          <FormRow label="Topic / Purpose">
            <input className={inputCls} value={form.topic} onChange={e => setForm({...form, topic: e.target.value})} placeholder="e.g. Probability revision" />
          </FormRow>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className={labelCls}>Start</label>
              <input className={inputCls} type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})} />
            </div>
            <div>
              <label className={labelCls}>End</label>
              <input className={inputCls} type="time" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})} />
            </div>
          </div>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────
//  NOTICES PANEL
// ─────────────────────────────────────────────────────────
function NoticesPanel() {
  const [notices, setNotices]   = useState([])
  const [showModal, setShowModal] = useState(false)
  const [text, setText]          = useState('')

  const load = useCallback(() => api.get('/school/notices').then(setNotices), [])
  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!text.trim()) return
    await api.post('/school/notices', { text: text.trim() })
    setText('')
    setShowModal(false)
    load()
  }

  const remove = async (id) => {
    await api.delete(`/school/notices/${id}`)
    load()
  }

  return (
    <>
      <Panel
        title="Notices"
        icon={Bell}
        action={<AddBtn onClick={() => setShowModal(true)} />}
      >
        {notices.length === 0 ? (
          <p className="text-[#3e4148] text-sm text-center py-6">No notices</p>
        ) : (
          <div className="p-3 space-y-2">
            {notices.map(n => (
              <div key={n.id} className="flex items-start gap-2 bg-[#22252a] rounded-lg px-3 py-2 group">
                <p className="flex-1 text-[#c8cdd4] text-sm leading-relaxed">{n.text}</p>
                <button onClick={() => remove(n.id)} className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity mt-0.5 shrink-0">
                  <X size={13} className="text-[#9aa0a6]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {showModal && (
        <Modal title="Add Notice" onClose={() => setShowModal(false)}>
          <FormRow label="Notice">
            <textarea
              className={`${inputCls} resize-none h-24`}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="e.g. Bring calculator tomorrow"
            />
          </FormRow>
          <SaveBtn onClick={save} />
        </Modal>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────
//  SCHOOL PAGE
// ─────────────────────────────────────────────────────────
export default function School() {
  const [viewDate, setViewDate] = useState(todaySchoolDate)
  const dateLabel = viewDate.toLocaleDateString('en-AU', { weekday:'long', day:'numeric', month:'long' })

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">

      {/* Header */}
      <div className="mb-4 shrink-0">
        <h2 className="text-xl font-bold text-[#e8eaed]">School</h2>
        <p className="text-[#5a5f66] text-xs mt-0.5">{dateLabel}</p>
      </div>

      <GoalPanel section="school" />

      {/* Grid layout */}
      <div
        className="flex-1 grid gap-4 min-h-0"
        style={{
          gridTemplateColumns: '1fr 1fr 1fr',
          gridTemplateRows:    '1fr 1fr',
        }}
      >
        {/* Timetable — top left, spans 2 cols */}
        <div style={{ gridColumn:'1 / 3', gridRow:'1' }}>
          <TimetablePanel viewDate={viewDate} setViewDate={setViewDate} />
        </div>

        {/* Deadlines — right column, spans 2 rows */}
        <div style={{ gridColumn:'3', gridRow:'1 / 3' }}>
          <DeadlinesPanel />
        </div>

        {/* Study — bottom left */}
        <div style={{ gridColumn:'1', gridRow:'2' }}>
          <StudyPanel viewDate={viewDate} />
        </div>

        {/* Notices — bottom centre */}
        <div style={{ gridColumn:'2', gridRow:'2' }}>
          <NoticesPanel />
        </div>
      </div>
    </div>
  )
}
