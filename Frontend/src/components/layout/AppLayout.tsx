import { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import Breadcrumbs from './Breadcrumbs'
import BottomNav from './BottomNav'
import CommandPalette from './CommandPalette'
import SetupBanner from '@/components/common/SetupBanner'
import { useAuthStore } from '@/stores/authStore'
import { getMe } from '@/api/me'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'

const SIDEBAR_COLLAPSED_KEY = 'sidebar-collapsed'

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  )
  const { setUser, user } = useAuthStore()
  const location = useLocation()

  useKeyboardShortcuts()

  useEffect(() => {
    if (!user) {
      getMe().then(setUser).catch(() => {})
    }
  }, [user, setUser])

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next))
      return next
    })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      <div
        className={`flex flex-1 flex-col overflow-hidden transition-all duration-200`}
      >
        <Header onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 overflow-y-auto p-4 pb-20 lg:p-6 lg:pb-6">
          <Breadcrumbs />
          <SetupBanner />
          <div
            key={location.pathname}
            className="animate-in fade-in duration-200"
          >
            <Outlet />
          </div>
        </main>
      </div>

      <BottomNav />
      <CommandPalette />
    </div>
  )
}
