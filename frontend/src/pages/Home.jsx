import { useNavigate } from 'react-router-dom'
import { BookOpen, Dumbbell, Briefcase, Target, DollarSign } from 'lucide-react'

const QUOTES = [
  "Small steps every day build the life you want.",
  "Show up, do the work, trust the process.",
  "Discipline is just choosing what you want most over what you want now.",
  "The only bad workout is the one you didn't do.",
  "Every expert was once a beginner who refused to quit.",
  "You don't have to be great to start, but you have to start to be great.",
  "Hard work beats talent when talent doesn't work hard.",
  "One percent better every single day.",
  "The pain of discipline is nothing compared to the pain of regret.",
  "Your future self is watching — make them proud.",
  "Success is the sum of small efforts repeated day in and day out.",
  "Don't stop when you're tired, stop when you're done.",
  "Consistency over intensity, always.",
  "Work hard in silence, let results make the noise.",
  "Push yourself because no one else is going to do it for you.",
]

const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)]

const sections = [
  { label: 'School',  icon: BookOpen,    to: '/school', color: '#4f8ef7' },
  { label: 'Gym',     icon: Dumbbell,    to: '/gym',    color: '#34d399' },
  { label: 'Work',    icon: Briefcase,   to: '/work',   color: '#f59e0b' },
  { label: 'Money',   icon: DollarSign,  to: '/money',  color: '#4ade80' },
  { label: 'Life',    icon: Target,      to: '/life',   color: '#a78bfa' },
]

export default function Home() {
  const navigate = useNavigate()
  const today = new Date().toLocaleDateString('en-AU', {
    weekday: 'long', day: 'numeric', month: 'long'
  })

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#1a1c1e]">

      {/* Greeting */}
      <div className="text-center mb-16">
        <h1 className="text-4xl font-bold text-[#e8eaed] tracking-tight">
          Hey, Hunter
        </h1>
        <p className="text-[#9aa0a6] text-sm mt-2">{today}</p>
        <p className="text-[#5a5f66] text-sm mt-4 max-w-sm italic">"{quote}"</p>
      </div>

      {/* Section icons */}
      <div className="flex gap-6">
        {sections.map(({ label, icon: Icon, to, color }) => (
          <button
            key={to}
            onClick={() => navigate(to)}
            className="group flex flex-col items-center gap-4 p-8 w-44 rounded-2xl
                       bg-[#22252a] border border-[#2e3138]
                       hover:border-[#3e4148] hover:bg-[#272b30]
                       transition-all duration-200 cursor-pointer"
          >
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center
                         transition-transform duration-200 group-hover:scale-110"
              style={{ backgroundColor: color + '18', border: `1px solid ${color}30` }}
            >
              <Icon size={26} style={{ color }} />
            </div>
            <span className="text-[#9aa0a6] text-sm font-medium group-hover:text-[#e8eaed] transition-colors">
              {label}
            </span>
          </button>
        ))}
      </div>

      {/* Subtle version tag */}
      <p className="absolute bottom-6 text-[#3e4148] text-xs">v1.0</p>
    </div>
  )
}
