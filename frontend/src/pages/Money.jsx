import { useState, useEffect, useCallback } from 'react'
import {
  DollarSign, TrendingUp, TrendingDown, Briefcase,
  Users, Zap, BarChart2, List, LayoutDashboard
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'
import { api } from '../lib/api'
import GoalPanel from '../components/GoalPanel'

// ─────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────
function fmtMoney(n) {
  if (n == null) return '—'
  return `$${Number(n).toFixed(2).replace(/\.00$/, '')}`
}

function fmtDate(str) {
  if (!str) return '—'
  return new Date(str + 'T00:00:00').toLocaleDateString('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short'
  })
}

function fmtMins(n) {
  if (!n) return '—'
  const h = Math.floor(n / 60), m = n % 60
  if (h && m) return `${h}h ${m}m`
  return h ? `${h}h` : `${m}m`
}

function today() { return new Date().toISOString().split('T')[0] }
function addDays(str, n) {
  const d = new Date(str); d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

const TABS = ['Dashboard', 'Income', 'Analytics']
const TAB_ICONS = { Dashboard: LayoutDashboard, Income: List, Analytics: BarChart2 }

// ─────────────────────────────────────────────────────────
//  SHARED UI
// ─────────────────────────────────────────────────────────
const inputCls = "w-full bg-[#13161a] border border-[#2e3138] rounded-lg px-3 py-2 text-[#e8eaed] text-sm focus:outline-none focus:border-blue-500/60 transition-colors"

function StatCard({ label, value, sub, trend, icon: Icon, colour = 'green' }) {
  const cols = { green: 'text-green-400', blue: 'text-blue-400', amber: 'text-amber-400', purple: 'text-purple-400' }
  return (
    <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
      <div className="flex items-start justify-between mb-2">
        <p className="text-[#5a5f66] text-xs">{label}</p>
        {Icon && <Icon size={14} className={cols[colour]} />}
      </div>
      <p className={`text-2xl font-bold ${cols[colour]}`}>{value}</p>
      {(sub || trend != null) && (
        <div className="flex items-center gap-1.5 mt-1">
          {trend != null && (
            trend >= 0
              ? <TrendingUp size={11} className="text-green-400" />
              : <TrendingDown size={11} className="text-red-400" />
          )}
          <p className="text-[#5a5f66] text-xs">
            {trend != null && <span className={trend >= 0 ? 'text-green-400' : 'text-red-400'}>{trend >= 0 ? '+' : ''}{trend}% </span>}
            {sub}
          </p>
        </div>
      )}
    </div>
  )
}

// Custom tooltip for recharts
function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[#22252a] border border-[#2e3138] rounded-lg px-3 py-2 text-xs">
      <p className="text-[#9aa0a6] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {p.name === 'income' ? fmtMoney(p.value) : p.value}</p>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  DASHBOARD TAB
// ─────────────────────────────────────────────────────────
function DashboardTab({ stats, jobs }) {
  const recentJobs = [...jobs]
    .filter(j => j.status === 'Completed')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  // Last 8 weeks for the line chart
  const chartData = stats.weekly_breakdown?.slice(-8) || []

  return (
    <div className="space-y-5">
      {/* Stats cards */}
      <div className="grid grid-cols-4 gap-3">
        <StatCard
          icon={DollarSign} label="This week" colour="green"
          value={fmtMoney(stats.week_income)}
          trend={stats.week_change_pct}
          sub="vs last week"
        />
        <StatCard
          icon={DollarSign} label="This month" colour="green"
          value={fmtMoney(stats.month_income)}
          trend={stats.month_change_pct}
          sub="vs last month"
        />
        <StatCard
          icon={Briefcase} label="Jobs completed" colour="blue"
          value={stats.month_jobs ?? 0}
          sub="this month"
        />
        <StatCard
          icon={TrendingUp} label="Avg job value" colour="amber"
          value={fmtMoney(stats.avg_job_price)}
          sub="all time"
        />
      </div>

      {/* Insight banner */}
      {stats.insights?.[0] && (
        <div className="bg-green-500/5 border border-green-500/20 rounded-xl px-4 py-3 flex items-center gap-2">
          <Zap size={14} className="text-green-400 shrink-0" />
          <p className="text-[#9aa0a6] text-sm">{stats.insights[0]}</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {/* Income chart */}
        <div className="col-span-2 bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-4">Income (last 8 weeks)</p>
          {chartData.every(d => d.income === 0) ? (
            <p className="text-[#3e4148] text-sm text-center py-8">No income data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2e3138" />
                <XAxis dataKey="week" tick={{ fill: '#5a5f66', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#5a5f66', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} width={45} />
                <Tooltip content={<ChartTip />} />
                <Line type="monotone" dataKey="income" name="income" stroke="#4ade80" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#4ade80' }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top clients */}
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Top clients</p>
          {!stats.top_clients?.length ? (
            <p className="text-[#3e4148] text-sm py-4 text-center">No data yet</p>
          ) : (
            <div className="space-y-2">
              {stats.top_clients.map((c, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#3e4148] text-xs w-4">{i + 1}</span>
                    <span className="text-[#e8eaed] text-sm truncate">{c.name}</span>
                  </div>
                  <span className="text-green-400 text-sm font-medium shrink-0 ml-2">{fmtMoney(c.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent jobs */}
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
        <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider px-4 py-3 border-b border-[#2e3138]">Recent completed jobs</p>
        {recentJobs.length === 0 ? (
          <p className="text-[#3e4148] text-sm text-center py-8">No completed jobs yet</p>
        ) : (
          <div className="divide-y divide-[#2e3138]">
            {recentJobs.map(j => (
              <div key={j.id} className="flex items-center gap-4 px-4 py-3">
                <p className="text-[#5a5f66] text-xs font-mono w-24 shrink-0">{fmtDate(j.date)}</p>
                <div className="flex-1 min-w-0">
                  <p className="text-[#e8eaed] text-sm">{j.client_name || '—'}</p>
                  <p className="text-[#5a5f66] text-xs">{j.job_type}</p>
                </div>
                <p className="text-green-400 font-semibold text-sm shrink-0">{fmtMoney(j.price_charged)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  INCOME TAB
// ─────────────────────────────────────────────────────────
function IncomeTab({ jobs, clients }) {
  const [period,       setPeriod]       = useState('all')
  const [filterClient, setFilterClient] = useState('')

  const t = today()
  const periodStart = {
    week:  addDays(t, -((new Date().getDay() + 6) % 7)),
    month: new Date().toISOString().slice(0, 7) + '-01',
    all:   '2000-01-01',
  }[period]

  const done = jobs
    .filter(j => j.status === 'Completed')
    .filter(j => j.date >= periodStart)
    .filter(j => !filterClient || String(j.client_id) === filterClient || j.client_name?.toLowerCase().includes(filterClient.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date))

  const total = done.reduce((s, j) => s + (j.price_charged || 0), 0)

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center gap-3">
        <div className="flex rounded-lg border border-[#2e3138] overflow-hidden">
          {[['week','This week'],['month','This month'],['all','All time']].map(([v,l]) => (
            <button
              key={v}
              onClick={() => setPeriod(v)}
              className={`px-3 py-1.5 text-sm transition-colors ${
                period === v ? 'bg-[#2e3138] text-[#e8eaed]' : 'text-[#5a5f66] hover:text-[#9aa0a6]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
        <select className={`${inputCls} max-w-48`} value={filterClient} onChange={e => setFilterClient(e.target.value)}>
          <option value="">All clients</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {filterClient && (
          <button onClick={() => setFilterClient('')} className="text-[#5a5f66] hover:text-[#9aa0a6] text-xs px-2 py-1 border border-[#2e3138] rounded-lg">
            Clear
          </button>
        )}
        <div className="ml-auto text-right">
          <p className="text-[#5a5f66] text-xs">{done.length} jobs</p>
          <p className="text-green-400 font-bold text-lg">{fmtMoney(total)}</p>
        </div>
      </div>

      {/* Job list */}
      {done.length === 0 ? (
        <p className="text-[#3e4148] text-sm text-center py-16">No income for this period</p>
      ) : (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl overflow-hidden">
          <div className="divide-y divide-[#2e3138]">
            {done.map(j => (
              <div key={j.id} className="flex items-center gap-4 px-4 py-3 hover:bg-[#22252a] transition-colors">
                <p className="text-[#5a5f66] text-xs font-mono w-28 shrink-0">{fmtDate(j.date)}</p>
                <div className="flex-1 min-w-0">
                  <p className="text-[#e8eaed] text-sm font-medium">{j.client_name || '—'}</p>
                  <p className="text-[#5a5f66] text-xs">{j.job_type}{j.address ? ` · ${j.address}` : ''}</p>
                </div>
                {j.time_taken > 0 && (
                  <div className="text-right shrink-0">
                    <p className="text-[#5a5f66] text-xs">{fmtMins(j.time_taken)}</p>
                    {j.price_charged && j.time_taken && (
                      <p className="text-[#3e4148] text-xs">{fmtMoney(Math.round(j.price_charged / (j.time_taken / 60)))}/hr</p>
                    )}
                  </div>
                )}
                <p className="text-green-400 font-semibold text-sm w-16 text-right shrink-0">{fmtMoney(j.price_charged)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  ANALYTICS TAB
// ─────────────────────────────────────────────────────────
function AnalyticsTab({ stats }) {
  const [chartView, setChartView] = useState('weekly')

  const chartData = chartView === 'weekly'
    ? (stats.weekly_breakdown || [])
    : (stats.monthly_breakdown || [])

  const hasData = chartData.some(d => d.income > 0)

  return (
    <div className="space-y-5">
      {/* Secondary stat cards */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          icon={TrendingUp} label="Best day ever" colour="green"
          value={fmtMoney(stats.best_day?.income)}
          sub={stats.best_day?.date ? fmtDate(stats.best_day.date) : undefined}
        />
        <StatCard
          icon={DollarSign} label="$/hour" colour="amber"
          value={stats.avg_per_hour ? fmtMoney(stats.avg_per_hour) : '—'}
          sub="avg when time is tracked"
        />
        <StatCard
          icon={Users} label="Total completed" colour="blue"
          value={stats.total_completed ?? 0}
          sub="jobs all time"
        />
      </div>

      {/* All insights */}
      {stats.insights?.length > 0 && (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Insights</p>
          <div className="space-y-2">
            {stats.insights.map((ins, i) => (
              <div key={i} className="flex items-start gap-2">
                <Zap size={13} className="text-green-400 mt-0.5 shrink-0" />
                <p className="text-[#9aa0a6] text-sm">{ins}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Income trend chart */}
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider">Income trend</p>
          <div className="flex rounded-lg border border-[#2e3138] overflow-hidden">
            {[['weekly','Weekly'],['monthly','Monthly']].map(([v,l]) => (
              <button
                key={v}
                onClick={() => setChartView(v)}
                className={`px-3 py-1 text-xs transition-colors ${
                  chartView === v ? 'bg-[#2e3138] text-[#e8eaed]' : 'text-[#5a5f66] hover:text-[#9aa0a6]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {!hasData ? (
          <p className="text-[#3e4148] text-sm text-center py-10">No data yet</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3138" />
              <XAxis
                dataKey={chartView === 'weekly' ? 'week' : 'month'}
                tick={{ fill: '#5a5f66', fontSize: 10 }}
                axisLine={false} tickLine={false}
              />
              <YAxis tick={{ fill: '#5a5f66', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} width={50} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="income" name="income" fill="#4ade80" radius={[3,3,0,0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Jobs per week/month */}
      <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
        <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-4">Jobs completed</p>
        {!hasData ? (
          <p className="text-[#3e4148] text-sm text-center py-8">No data yet</p>
        ) : (
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2e3138" />
              <XAxis
                dataKey={chartView === 'weekly' ? 'week' : 'month'}
                tick={{ fill: '#5a5f66', fontSize: 10 }}
                axisLine={false} tickLine={false}
              />
              <YAxis tick={{ fill: '#5a5f66', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} width={25} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="jobs" name="jobs" fill="#60a5fa" radius={[3,3,0,0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Job type breakdown */}
      {stats.job_types?.length > 0 && (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Income by job type</p>
          <div className="space-y-2">
            {stats.job_types.map((t, i) => {
              const max = stats.job_types[0].total
              const pct = max > 0 ? Math.round(t.total / max * 100) : 0
              return (
                <div key={i} className="flex items-center gap-3">
                  <p className="text-[#9aa0a6] text-xs w-40 shrink-0 truncate">{t.type}</p>
                  <div className="flex-1 bg-[#13161a] rounded-full h-1.5">
                    <div className="bg-green-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[#e8eaed] text-xs w-16 text-right shrink-0">{fmtMoney(t.total)}</p>
                  <p className="text-[#5a5f66] text-xs w-10 text-right shrink-0">{t.jobs}j</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Top clients */}
      {stats.top_clients?.length > 0 && (
        <div className="bg-[#1e2124] border border-[#2e3138] rounded-xl p-4">
          <p className="text-[#9aa0a6] text-xs font-semibold uppercase tracking-wider mb-3">Top clients by revenue</p>
          <div className="space-y-2">
            {stats.top_clients.map((c, i) => {
              const max = stats.top_clients[0].total
              const pct = max > 0 ? Math.round(c.total / max * 100) : 0
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-[#3e4148] text-xs w-4 shrink-0">{i + 1}</span>
                  <p className="text-[#9aa0a6] text-xs w-36 shrink-0 truncate">{c.name}</p>
                  <div className="flex-1 bg-[#13161a] rounded-full h-1.5">
                    <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[#e8eaed] text-xs w-16 text-right shrink-0">{fmtMoney(c.total)}</p>
                  <p className="text-[#5a5f66] text-xs w-10 text-right shrink-0">{c.jobs}j</p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────
//  MONEY PAGE
// ─────────────────────────────────────────────────────────
export default function Money() {
  const [tab,     setTab]     = useState('Dashboard')
  const [stats,   setStats]   = useState({})
  const [jobs,    setJobs]    = useState([])
  const [clients, setClients] = useState([])

  const load = useCallback(() => Promise.all([
    api.get('/work/money').then(setStats),
    api.get('/work/jobs').then(setJobs),
    api.get('/work/clients').then(setClients),
  ]), [])

  useEffect(() => { load() }, [load])

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="mb-3 shrink-0">
        <h2 className="text-xl font-bold text-[#e8eaed]">Money</h2>
        <p className="text-[#5a5f66] text-xs mt-0.5">
          {new Date().toLocaleDateString('en-AU', { weekday:'long', day:'numeric', month:'long' })}
        </p>
      </div>

      <GoalPanel section="money" />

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

      {/* Content */}
      <div className="flex-1 pb-8">
        {tab === 'Dashboard'  && <DashboardTab  stats={stats} jobs={jobs} />}
        {tab === 'Income'     && <IncomeTab     jobs={jobs} clients={clients} />}
        {tab === 'Analytics'  && <AnalyticsTab  stats={stats} />}
      </div>
    </div>
  )
}
