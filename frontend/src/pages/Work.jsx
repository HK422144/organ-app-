import { useState, useEffect, useCallback } from 'react'
import {
  Plus, X, Phone, MapPin,
  Users, CheckCircle, Calendar, TrendingUp, Search
} from 'lucide-react'
import { api } from '../lib/api'
import GoalPanel from '../components/GoalPanel'

// ─────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────
const STATUSES = ['Booked', 'Confirmed', 'Completed', 'Cancelled']

const STATUS_STYLE = {
  Booked:    'bg-blue-500/15 text-blue-300 border-blue-500/25',
  Confirmed: 'bg-green-500/15 text-green-300 border-green-500/25',
  Completed: 'bg-[#2e3138] text-[#9aa0a6] border-[#3e4148]',
  Cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
}


// ─────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────
function today() { return new Date().toISOString().split('T')[0] }

function addDays(dateStr, n) {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

function fmtDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short'
  })
}

function fmtMoney(n) {
  return `$${Number(n ?? 0).toFixed(2).replace(/\.00$/, '')}`
}

function fmtMins(n) {
  if (!n) return '—'
  const h = Math.floor(n / 60)
  const m = n % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

function groupByDay(jobs) {
  const t = today()
  const t1 = addDays(t, 1)
  const t7 = addDays(t, 7)

  const groups = { Today: [], Tomorrow: [], 'This week': [], Future: [] }
  jobs.forEach(j => {
    const d = j.date
    if (d === t)       groups['Today'].push(j)
    else if (d === t1) groups['Tomorrow'].push(j)
    else if (d <= t7)  groups['This week'].push(j)
    else               groups['Future'].push(j)
  })
  return groups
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
          <button onClick={onClose} className="text-[#5a5f66] hover:text-[#9aa0a6] transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

function FormRow({ label, children }) {
  return (
    <div className="mb-4">
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  )
}

function SaveBtn({ onClick, label = 'Save' }) {
  return (
    <button
      onClick={onClick}
      className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 rounded-lg transition-colors"
    >
      {label}
    </button>
  )
}


function JobCard({ job, onEdit, onDelete, compact = false }) {
  return (
    <div
      className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4 hover:border-[#3e4148] transition-colors cursor-pointer group"
      onClick={() => onEdit(job)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[#e8eaed] font-semibold text-sm">{job.client_name || 'No client'}</span>
            <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_STYLE[job.status]}`}>
              {job.status}
            </span>
          </div>
          <p className="text-[#9aa0a6] text-xs mt-0.5">{job.job_type}</p>
          {!compact && (
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {job.address && (
                <span className="flex items-center gap-1 text-[#5a5f66] text-xs">
                  <MapPin size={10} /> {job.address}
                </span>
              )}
              <span className="flex items-center gap-1 text-[#5a5f66] text-xs">
                <Calendar size={10} /> {fmtDate(job.date)}{job.time ? ` · ${job.time}` : ''}
              </span>
            </div>
          )}
        </div>
        <button
          onClick={e => { e.stopPropagation(); onDelete(job.id) }}
          className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity shrink-0"
        >
          <X size={13} className="text-[#9aa0a6]" />
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  JOB FORM (shared between add + edit)
// ─────────────────────────────────────────────────────────
function JobForm({ initial, clients, onSave, onClose, title }) {
  const blankForm = {
    client_id: '', client_name: '', address: '', date: today(),
    time: '', job_type: '', price_quoted: '', price_charged: '',
    status: 'Booked', time_taken: '', costs: '', notes: ''
  }
  const [form, setForm] = useState(initial
    ? { ...initial, price_quoted: initial.price_quoted || '', price_charged: initial.price_charged || '', costs: initial.costs || '', time_taken: initial.time_taken || '' }
    : blankForm
  )

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleClientChange = (id) => {
    set('client_id', id)
    if (id) {
      const c = clients.find(c => String(c.id) === String(id))
      if (c) {
        set('client_name', c.name)
        if (!form.address) set('address', c.address)
      }
    }
  }

  const save = () => {
    if (!form.date) return
    onSave({
      ...form,
      client_id:     form.client_id ? Number(form.client_id) : null,
      price_quoted:  Number(form.price_quoted)  || 0,
      price_charged: Number(form.price_charged) || 0,
      time_taken:    Number(form.time_taken)    || 0,
      costs:         Number(form.costs)         || 0,
    })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className={labelCls}>Client</label>
          <select
            className={inputCls}
            value={form.client_id || ''}
            onChange={e => handleClientChange(e.target.value)}
          >
            <option value="">— No client —</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Client name (if no profile)</label>
          <input
            className={inputCls}
            value={form.client_name}
            onChange={e => set('client_name', e.target.value)}
            placeholder="e.g. John Smith"
          />
        </div>
      </div>
      <FormRow label="Address">
        <input className={inputCls} value={form.address} onChange={e => set('address', e.target.value)} placeholder="e.g. 42 Oak St, Suburb" />
      </FormRow>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className={labelCls}>Date</label>
          <input className={inputCls} type="date" value={form.date} onChange={e => set('date', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Time</label>
          <input className={inputCls} type="time" value={form.time} onChange={e => set('time', e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className={labelCls}>Job type</label>
          <input
            className={inputCls}
            value={form.job_type}
            onChange={e => set('job_type', e.target.value)}
            placeholder="e.g. Driveway clean"
          />
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select className={inputCls} value={form.status} onChange={e => set('status', e.target.value)}>
            {STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className={labelCls}>Price quoted ($)</label>
          <input className={inputCls} type="number" min="0" step="5" value={form.price_quoted} onChange={e => set('price_quoted', e.target.value)} placeholder="0" />
        </div>
        <div>
          <label className={labelCls}>Price charged ($)</label>
          <input className={inputCls} type="number" min="0" step="5" value={form.price_charged} onChange={e => set('price_charged', e.target.value)} placeholder="0" />
        </div>
      </div>
      {/* Completion fields — only shown when completing */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className={labelCls}>Time taken (mins)</label>
          <input className={inputCls} type="number" min="0" value={form.time_taken} onChange={e => set('time_taken', e.target.value)} placeholder="e.g. 90" />
        </div>
        <div>
          <label className={labelCls}>Costs — fuel/chemicals ($)</label>
          <input className={inputCls} type="number" min="0" step="1" value={form.costs} onChange={e => set('costs', e.target.value)} placeholder="0" />
        </div>
      </div>
      <FormRow label="Notes">
        <textarea className={`${inputCls} resize-none h-20`} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any extra details..." />
      </FormRow>
      <SaveBtn onClick={save} />
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────
//  DASHBOARD TAB
// ─────────────────────────────────────────────────────────
function DashboardTab({ jobs, clients, onAddJob, onEditJob, onDeleteJob }) {
  const t = today()
  const t1 = addDays(t, 4)

  const todayJobs    = jobs.filter(j => j.date === t && j.status !== 'Cancelled')
  const upcomingJobs = jobs.filter(j => j.date > t && j.date <= t1 && j.status !== 'Cancelled').slice(0, 6)
  const recentDone   = jobs.filter(j => j.status === 'Completed').slice(-6).reverse()

  // Quick summary strip — job counts only, no money
  const activeClients = clients.filter(c => c.job_count > 0).length
  const bookedCount   = jobs.filter(j => j.status === 'Booked' || j.status === 'Confirmed').length

  return (
    <div className="space-y-6">
      {/* Light summary strip */}
      <div className="flex gap-6 px-1">
        {[
          { label: 'Today',          value: todayJobs.length },
          { label: 'Upcoming',       value: bookedCount },
          { label: 'Active clients', value: activeClients },
          { label: 'Completed total',value: jobs.filter(j => j.status === 'Completed').length },
        ].map(s => (
          <div key={s.label} className="flex items-baseline gap-2">
            <span className="text-[#e8eaed] text-2xl font-bold">{s.value}</span>
            <span className="text-[#5a5f66] text-xs">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Today */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Today</h3>
            <button onClick={onAddJob} className="flex items-center gap-1 text-[#5a5f66] hover:text-[#9aa0a6] text-xs transition-colors">
              <Plus size={13} /> Add job
            </button>
          </div>
          {todayJobs.length === 0 ? (
            <p className="text-[#3e4148] text-sm py-4 text-center">Nothing today</p>
          ) : (
            <div className="space-y-2">
              {todayJobs.map(j => (
                <JobCard key={j.id} job={j} onEdit={onEditJob} onDelete={onDeleteJob} compact />
              ))}
            </div>
          )}
        </div>

        {/* Upcoming */}
        <div>
          <h3 className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Coming up</h3>
          {upcomingJobs.length === 0 ? (
            <p className="text-[#3e4148] text-sm py-4 text-center">Nothing scheduled</p>
          ) : (
            <div className="space-y-2">
              {upcomingJobs.map(j => (
                <JobCard key={j.id} job={j} onEdit={onEditJob} onDelete={onDeleteJob} compact />
              ))}
            </div>
          )}
        </div>

        {/* Recent completed */}
        <div>
          <h3 className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Recently done</h3>
          {recentDone.length === 0 ? (
            <p className="text-[#3e4148] text-sm py-4 text-center">No completed jobs yet</p>
          ) : (
            <div className="space-y-2">
              {recentDone.map(j => (
                <JobCard key={j.id} job={j} onEdit={onEditJob} onDelete={onDeleteJob} compact />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  UPCOMING JOBS TAB
// ─────────────────────────────────────────────────────────
function UpcomingTab({ jobs, onAddJob, onEditJob, onDeleteJob }) {
  const active = jobs
    .filter(j => j.status !== 'Completed' && j.status !== 'Cancelled')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  const groups = groupByDay(active)

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={onAddJob}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-2 rounded-lg transition-colors"
        >
          <Plus size={14} /> Add job
        </button>
      </div>

      {Object.entries(groups).map(([label, grpJobs]) => grpJobs.length === 0 ? null : (
        <div key={label}>
          <h3 className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
            {label === 'Today' && <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />}
            {label === 'Tomorrow' && <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />}
            {label === 'This week' && <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />}
            {label === 'Future' && <span className="w-2 h-2 rounded-full bg-[#3e4148] inline-block" />}
            {label}
          </h3>
          <div className="space-y-2">
            {grpJobs.map(j => <JobCard key={j.id} job={j} onEdit={onEditJob} onDelete={onDeleteJob} />)}
          </div>
        </div>
      ))}

      {active.length === 0 && (
        <p className="text-[#3e4148] text-sm text-center py-16">No upcoming jobs — add one above</p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  CLIENTS TAB
// ─────────────────────────────────────────────────────────
function ClientsTab({ clients, jobs, onRefresh }) {
  const [search, setSearch]         = useState('')
  const [selected, setSelected]     = useState(null)
  const [showAddClient, setShowAdd] = useState(false)
  const [showEditClient, setEdit]   = useState(null)
  const [form, setForm]             = useState({ name:'', phone:'', address:'', notes:'' })

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.address.toLowerCase().includes(search.toLowerCase())
  )

  const selectedJobs = selected
    ? jobs.filter(j => j.client_id === selected.id).sort((a, b) => b.date.localeCompare(a.date))
    : []

  const openAdd = () => {
    setForm({ name:'', phone:'', address:'', notes:'' })
    setShowAdd(true)
  }

  const saveClient = async () => {
    if (!form.name.trim()) return
    await api.post('/work/clients', form)
    setShowAdd(false)
    onRefresh()
  }

  const saveEdit = async () => {
    if (!form.name.trim()) return
    await api.put(`/work/clients/${showEditClient.id}`, form)
    setEdit(null)
    onRefresh()
    if (selected?.id === showEditClient.id) setSelected({ ...selected, ...form })
  }

  const deleteClient = async (id) => {
    if (!confirm('Delete this client and all their jobs?')) return
    await api.delete(`/work/clients/${id}`)
    if (selected?.id === id) setSelected(null)
    onRefresh()
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-14rem)]">
      {/* Client list */}
      <div className="w-72 shrink-0 flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5a5f66]" />
            <input
              className={`${inputCls} pl-8`}
              placeholder="Search clients..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={openAdd}
            className="bg-blue-600 hover:bg-blue-500 text-white px-3 rounded-lg transition-colors"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2">
          {filtered.map(c => (
            <div
              key={c.id}
              onClick={() => setSelected(c)}
              className={`rounded-xl border p-3 cursor-pointer transition-all ${
                selected?.id === c.id
                  ? 'border-blue-500/50 bg-blue-500/5'
                  : 'border-[#2e3138] bg-[#1e2124] hover:border-[#3e4148]'
              }`}
            >
              <p className="text-[#e8eaed] text-sm font-medium">{c.name}</p>
              <p className="text-[#5a5f66] text-xs mt-0.5">{c.job_count} job{c.job_count !== 1 ? 's' : ''}</p>
              {c.last_job_date && (
                <p className="text-[#3e4148] text-xs mt-0.5">Last: {fmtDate(c.last_job_date)}</p>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-[#3e4148] text-sm text-center py-8">No clients found</p>
          )}
        </div>
      </div>

      {/* Client detail */}
      <div className="flex-1 overflow-y-auto">
        {!selected ? (
          <div className="flex items-center justify-center h-full text-[#3e4148] text-sm">
            Select a client to view their profile
          </div>
        ) : (
          <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl h-full overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between p-5 border-b border-[#2e3138]">
              <div>
                <h2 className="text-[#e8eaed] text-lg font-bold">{selected.name}</h2>
                <div className="flex items-center gap-4 mt-1 flex-wrap">
                  {selected.phone && (
                    <span className="flex items-center gap-1 text-[#9aa0a6] text-xs">
                      <Phone size={11} /> {selected.phone}
                    </span>
                  )}
                  {selected.address && (
                    <span className="flex items-center gap-1 text-[#9aa0a6] text-xs">
                      <MapPin size={11} /> {selected.address}
                    </span>
                  )}
                </div>
                {selected.notes && (
                  <p className="text-[#5a5f66] text-xs mt-2 max-w-lg">{selected.notes}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setForm({ name: selected.name, phone: selected.phone, address: selected.address, notes: selected.notes }); setEdit(selected) }}
                  className="text-[#5a5f66] hover:text-[#9aa0a6] text-xs px-3 py-1.5 rounded-lg border border-[#2e3138] transition-all"
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteClient(selected.id)}
                  className="text-red-500/60 hover:text-red-400 text-xs px-3 py-1.5 rounded-lg border border-[#2e3138] transition-all"
                >
                  Delete
                </button>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-px border-b border-[#2e3138]">
              {[
                { label: 'Total jobs', value: selectedJobs.length },
                { label: 'Completed', value: selectedJobs.filter(j => j.status === 'Completed').length },
                { label: 'Last job', value: selected.last_job_date ? fmtDate(selected.last_job_date) : '—' },
              ].map(s => (
                <div key={s.label} className="px-5 py-3">
                  <p className="text-[#5a5f66] text-xs">{s.label}</p>
                  <p className="text-[#e8eaed] font-semibold text-sm mt-0.5">{s.value}</p>
                </div>
              ))}
            </div>

            {/* Job history */}
            <div className="p-4">
              <h3 className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Job history</h3>
              {selectedJobs.length === 0 ? (
                <p className="text-[#3e4148] text-sm py-4">No jobs yet</p>
              ) : (
                <div className="space-y-2">
                  {selectedJobs.map(j => (
                    <div key={j.id} className="flex items-center gap-3 py-2 border-b border-[#2e3138] last:border-0">
                      <CheckCircle size={13} className={j.status === 'Completed' ? 'text-green-400' : 'text-[#3e4148]'} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[#e8eaed] text-sm">{j.job_type}</p>
                        <p className="text-[#5a5f66] text-xs">{fmtDate(j.date)}{j.time ? ` · ${j.time}` : ''}</p>
                      </div>
                      {j.time_taken > 0 && (
                        <p className="text-[#5a5f66] text-xs shrink-0">{fmtMins(j.time_taken)}</p>
                      )}
                      <span className={`text-xs px-1.5 py-0.5 rounded border shrink-0 ${STATUS_STYLE[j.status]}`}>{j.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {showAddClient && (
        <Modal title="Add Client" onClose={() => setShowAdd(false)}>
          {['name','phone','address','notes'].map(f => (
            <FormRow key={f} label={f.charAt(0).toUpperCase() + f.slice(1)}>
              <input className={inputCls} value={form[f]} onChange={e => setForm(x => ({...x, [f]: e.target.value}))} />
            </FormRow>
          ))}
          <SaveBtn onClick={saveClient} />
        </Modal>
      )}

      {showEditClient && (
        <Modal title="Edit Client" onClose={() => setEdit(null)}>
          {['name','phone','address','notes'].map(f => (
            <FormRow key={f} label={f.charAt(0).toUpperCase() + f.slice(1)}>
              <input className={inputCls} value={form[f]} onChange={e => setForm(x => ({...x, [f]: e.target.value}))} />
            </FormRow>
          ))}
          <SaveBtn onClick={saveEdit} />
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  JOB HISTORY TAB
// ─────────────────────────────────────────────────────────
function HistoryTab({ jobs, clients, onEditJob, onDeleteJob }) {
  const [filterClient, setFilterClient] = useState('')
  const [filterType,   setFilterType]   = useState('')

  const done = jobs
    .filter(j => j.status === 'Completed')
    .filter(j => !filterClient || String(j.client_id) === filterClient || j.client_name.toLowerCase().includes(filterClient.toLowerCase()))
    .filter(j => !filterType   || j.job_type === filterType)
    .sort((a, b) => b.date.localeCompare(a.date))

  const usedTypes = [...new Set(jobs.filter(j => j.status === 'Completed').map(j => j.job_type))].filter(Boolean)

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-3">
        <select className={inputCls} style={{ maxWidth: 220 }} value={filterClient} onChange={e => setFilterClient(e.target.value)}>
          <option value="">All clients</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={inputCls} style={{ maxWidth: 200 }} value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">All job types</option>
          {usedTypes.map(t => <option key={t}>{t}</option>)}
        </select>
        {(filterClient || filterType) && (
          <button
            onClick={() => { setFilterClient(''); setFilterType('') }}
            className="text-[#5a5f66] hover:text-[#9aa0a6] text-sm px-3 py-1 rounded-lg border border-[#2e3138] transition-all"
          >
            Clear
          </button>
        )}
      </div>

      {/* Job list */}
      {done.length === 0 ? (
        <p className="text-[#3e4148] text-sm text-center py-16">No completed jobs yet</p>
      ) : (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
          <div className="divide-y divide-[#2e3138]">
            {done.map(j => (
              <div
                key={j.id}
                className="flex items-center gap-4 px-4 py-3 hover:bg-[#22252a] transition-colors cursor-pointer group"
                onClick={() => onEditJob(j)}
              >
                <div className="w-28 shrink-0">
                  <p className="text-[#9aa0a6] text-xs font-mono">{fmtDate(j.date)}</p>
                  {j.time && <p className="text-[#5a5f66] text-xs">{j.time}</p>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[#e8eaed] text-sm font-medium">{j.client_name || '—'}</p>
                  <p className="text-[#5a5f66] text-xs">{j.job_type}{j.address ? ` · ${j.address}` : ''}</p>
                </div>
                {j.time_taken > 0 && (
                  <p className="text-[#5a5f66] text-xs shrink-0">{fmtMins(j.time_taken)}</p>
                )}
                <button
                  onClick={e => { e.stopPropagation(); onDeleteJob(j.id) }}
                  className="opacity-0 group-hover:opacity-30 hover:!opacity-70 transition-opacity"
                >
                  <X size={13} className="text-[#9aa0a6]" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  WORK PAGE
// ─────────────────────────────────────────────────────────
const TABS = ['Dashboard', 'Upcoming', 'Clients', 'History']
const TAB_ICONS = { Dashboard: TrendingUp, Upcoming: Calendar, Clients: Users, History: CheckCircle }

export default function Work() {
  const [tab,     setTab]     = useState('Dashboard')
  const [jobs,    setJobs]    = useState([])
  const [clients, setClients] = useState([])
  const [addJob,  setAddJob]  = useState(false)
  const [editJob, setEditJob] = useState(null)   // job object being edited

  const loadJobs    = useCallback(() => api.get('/work/jobs').then(setJobs), [])
  const loadClients = useCallback(() => api.get('/work/clients').then(setClients), [])

  const loadAll = useCallback(() => Promise.all([loadJobs(), loadClients()]), [loadJobs, loadClients])

  useEffect(() => { loadAll() }, [loadAll])

  const saveJob = async (data) => {
    if (editJob) {
      await api.put(`/work/jobs/${editJob.id}`, data)
    } else {
      await api.post('/work/jobs', data)
    }
    setAddJob(false)
    setEditJob(null)
    loadAll()
  }

  const deleteJob = async (id) => {
    await api.delete(`/work/jobs/${id}`)
    loadAll()
  }

  const openEditJob = (job) => setEditJob(job)

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="mb-5 shrink-0">
        <h2 className="text-xl font-bold text-[#e8eaed]">Work</h2>
        <p className="text-[#5a5f66] text-xs mt-0.5">
          {new Date().toLocaleDateString('en-AU', { weekday:'long', day:'numeric', month:'long' })}
        </p>
      </div>

      <GoalPanel section="work" />

      {/* Tabs */}
      <div className="flex gap-1 mb-5 shrink-0">
        {TABS.map(t => {
          const Icon = TAB_ICONS[t]
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t
                  ? 'bg-[#2e3138] text-[#e8eaed]'
                  : 'text-[#5a5f66] hover:text-[#9aa0a6] hover:bg-[#1e2124]'
              }`}
            >
              <Icon size={13} />
              {t}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <div className="flex-1">
        {tab === 'Dashboard' && (
          <DashboardTab
            jobs={jobs} clients={clients}
            onAddJob={() => setAddJob(true)}
            onEditJob={openEditJob}
            onDeleteJob={deleteJob}
          />
        )}
        {tab === 'Upcoming' && (
          <UpcomingTab
            jobs={jobs}
            onAddJob={() => setAddJob(true)}
            onEditJob={openEditJob}
            onDeleteJob={deleteJob}
          />
        )}
        {tab === 'Clients' && (
          <ClientsTab
            clients={clients}
            jobs={jobs}
            onRefresh={loadAll}
          />
        )}
        {tab === 'History' && (
          <HistoryTab
            jobs={jobs}
            clients={clients}
            onEditJob={openEditJob}
            onDeleteJob={deleteJob}
          />
        )}
      </div>

      {/* Add / Edit job modal */}
      {(addJob || editJob) && (
        <JobForm
          title={editJob ? 'Edit Job' : 'Add Job'}
          initial={editJob}
          clients={clients}
          onSave={saveJob}
          onClose={() => { setAddJob(false); setEditJob(null) }}
        />
      )}
    </div>
  )
}
