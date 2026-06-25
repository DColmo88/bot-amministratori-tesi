import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  MessageSquareWarning,
  CalendarDays,
  Building2,
  MoreHorizontal,
  Wrench,
  Bot,
  User,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState } from 'react'

const primaryNavItems = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/segnalazioni', label: 'Segnalazioni', icon: MessageSquareWarning },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/condomini', label: 'Condomini', icon: Building2 },
]

const extraNavItems = [
  { to: '/professionisti', label: 'Professionisti', icon: Wrench },
  { to: '/assistente', label: 'Assistente', icon: Bot },
  { to: '/profilo', label: 'Profilo', icon: User },
]

export default function BottomNav() {
  const [sheetOpen, setSheetOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const isExtraActive = extraNavItems.some((item) =>
    item.to === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.to)
  )

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-card/95 backdrop-blur-md border-border lg:hidden">
        <div className="flex items-stretch">
          {primaryNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center py-2 gap-1 text-[11px] font-medium transition-colors relative',
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={cn('h-5 w-5 transition-all duration-150', isActive && 'scale-105')}
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  <span className="leading-none">{item.label}</span>
                  {isActive && (
                    <div className="absolute bottom-1 h-[3px] w-5 rounded-full bg-primary" />
                  )}
                </>
              )}
            </NavLink>
          ))}

          {/* Bottone "Altro" */}
          <button
            onClick={() => setSheetOpen(true)}
            className={cn(
              'flex flex-1 flex-col items-center justify-center py-2 gap-1 text-[11px] font-medium transition-colors relative',
              isExtraActive ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <MoreHorizontal
              className={cn('h-5 w-5 transition-all duration-150', isExtraActive && 'scale-105')}
              strokeWidth={isExtraActive ? 2.2 : 1.8}
            />
            <span className="leading-none">Altro</span>
            {isExtraActive && (
              <div className="absolute bottom-1 h-[3px] w-5 rounded-full bg-primary" />
            )}
          </button>
        </div>
      </nav>

      {/* Sheet overlay per le voci extra */}
      {sheetOpen && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-black/40 lg:hidden"
            onClick={() => setSheetOpen(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 z-[70] rounded-t-2xl bg-card border-t border-border p-4 pb-8 lg:hidden animate-in slide-in-from-bottom duration-200">
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-muted" />
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3 px-1">
              Altro
            </p>
            <div className="space-y-1">
              {extraNavItems.map((item) => {
                const isActive = item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to)
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to)
                      setSheetOpen(false)
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <item.icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </>
  )
}
