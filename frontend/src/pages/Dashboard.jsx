export default function Dashboard() {
  const today = new Date().toLocaleDateString('en-AU', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  })

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Dashboard</h2>
        <p className="text-slate-400 text-sm mt-1">{today}</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#161b22] border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Today's Priorities</h3>
          <p className="text-slate-500 text-sm">No priorities set yet.</p>
        </div>
        <div className="bg-[#161b22] border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Upcoming Assignments</h3>
          <p className="text-slate-500 text-sm">No assignments yet.</p>
        </div>
        <div className="bg-[#161b22] border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Today's Gym</h3>
          <p className="text-slate-500 text-sm">No session planned.</p>
        </div>
      </div>
    </div>
  )
}
