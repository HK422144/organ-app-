import { useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom'
import { BookOpen, Dumbbell, Briefcase, Target, DollarSign, ChevronRight, ChevronLeft, Home as HomeIcon } from 'lucide-react'

import Home   from './pages/Home'
import School from './pages/School'
import Work   from './pages/Work'
import Gym    from './pages/Gym'
import Money  from './pages/Money'
import Life   from './pages/Life'

const navItems = [
  { to: '/school', label: 'School', icon: BookOpen    },
  { to: '/gym',    label: 'Gym',    icon: Dumbbell    },
  { to: '/work',   label: 'Work',   icon: Briefcase   },
  { to: '/money',  label: 'Money',  icon: DollarSign  },
  { to: '/life',   label: 'Life',   icon: Target      },
]

function ComingSoon({ name }) {
  return (
    <div className="flex items-center justify-center h-64">
      <p className="text-[#5a5f66] text-lg">{name} — coming soon</p>
    </div>
  )
}

// Layout used for all pages except home
function AppLayout({ children }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#1a1c1e] flex">

      {/* ── Sidebar drawer ── */}
      <aside
        className="fixed top-0 left-0 h-screen bg-[#1e2124] border-r border-[#2e3138]
                   flex flex-col z-20 transition-transform duration-300 ease-in-out"
        style={{
          width: '25vw',
          transform: open ? 'translateX(0)' : 'translateX(-100%)',
        }}
      >
        {/* Home link */}
        <div className="px-5 py-5 border-b border-[#2e3138]">
          <NavLink
            to="/"
            className="flex items-center gap-2 text-[#9aa0a6] hover:text-[#e8eaed] text-sm transition-colors"
          >
            <HomeIcon size={15} />
            Home
          </NavLink>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#2d3748] text-[#e8eaed]'
                    : 'text-[#9aa0a6] hover:bg-[#22252a] hover:text-[#e8eaed]'
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ── Overlay (close sidebar when clicking outside) ── */}
      {open && (
        <div
          className="fixed inset-0 z-10 bg-black/30"
          onClick={() => setOpen(false)}
        />
      )}

      {/* ── Sidebar toggle tab ── */}
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed top-1/2 -translate-y-1/2 z-30
                   flex items-center justify-center
                   bg-[#22252a] border border-[#2e3138]
                   hover:bg-[#2a2d33] hover:border-[#3e4148]
                   transition-all duration-200 rounded-r-lg cursor-pointer"
        style={{ left: 0, width: '1.5625vw', height: '56px' }}
        aria-label="Toggle sidebar"
      >
        {open
          ? <ChevronLeft size={12} className="text-[#9aa0a6]" />
          : <ChevronRight size={12} className="text-[#9aa0a6]" />
        }
      </button>

      {/* ── Main content ── */}
      <main className="flex-1 p-8 pl-10">
        {children}
      </main>
    </div>
  )
}

// Wrapper that picks the right layout based on route
function Layout() {
  const location = useLocation()
  const isHome = location.pathname === '/'

  if (isHome) {
    return <Home />
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/school" element={<School />} />
        <Route path="/gym"    element={<Gym />} />
        <Route path="/work"   element={<Work />} />
        <Route path="/money"  element={<Money />} />
        <Route path="/life"   element={<Life />} />
      </Routes>
    </AppLayout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/*" element={<Layout />} />
      </Routes>
    </BrowserRouter>
  )
}
