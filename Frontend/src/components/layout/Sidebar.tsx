import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  MessageSquareWarning,
  CalendarDays,
  Building2,
  Wrench,
  User,
  Bot,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const navGroups = [
  {
    label: 'Operazioni',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/segnalazioni', label: 'Segnalazioni', icon: MessageSquareWarning },
      { to: '/calendario', label: 'Calendario', icon: CalendarDays },
    ],
  },
  {
    label: 'Configurazione',
    items: [
      { to: '/condomini', label: 'Condomini', icon: Building2 },
      { to: '/professionisti', label: 'Professionisti', icon: Wrench },
      { to: '/assistente', label: 'Assistente', icon: Bot },
      { to: '/profilo', label: 'Profilo', icon: User },
    ],
  },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
  collapsed: boolean
  onToggleCollapse: () => void
}

export default function Sidebar({
  open,
  onClose,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col transition-all duration-200 lg:static lg:z-auto lg:translate-x-0',
          'bg-[hsl(var(--sidebar))] text-[hsl(var(--sidebar-foreground))]',
          open ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {/* Logo */}
        <div
          className={cn(
            'flex h-16 items-center shrink-0 border-b border-white/[0.08]',
            collapsed ? 'justify-center px-2' : 'gap-3 px-5'
          )}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 shrink-0">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <span className="text-base font-bold text-white tracking-tight">
              CondoAdmin
            </span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-widest text-white/40">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                        collapsed ? 'justify-center gap-0' : 'gap-3',
                        isActive
                          ? 'bg-white/[0.12] text-white sidebar-link-active'
                          : 'text-white/60 hover:bg-white/[0.06] hover:text-white/90'
                      )
                    }
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" />
                    {!collapsed && item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle — desktop only */}
        <div className="hidden lg:flex border-t border-white/[0.08] p-3 justify-end">
          <button
            onClick={onToggleCollapse}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/40 hover:bg-white/[0.08] hover:text-white/70 transition-all duration-150"
            title={collapsed ? 'Espandi sidebar' : 'Comprimi sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>
    </>
  )
}
