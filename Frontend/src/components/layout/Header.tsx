import { Menu, LogOut, Search, User, Phone } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import NotificationPanel from './NotificationPanel'
import DarkModeToggle from '@/components/common/DarkModeToggle'
import { getVapiConfig } from '@/api/vapi'

interface HeaderProps {
  onMenuClick: () => void
}

export default function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuthStore()
  const { openCommandPalette } = useUiStore()
  const navigate = useNavigate()

  const { data: vapiConfig } = useQuery({
    queryKey: ['vapi-config'],
    queryFn: getVapiConfig,
    staleTime: 5 * 60 * 1000,
    enabled: !!user,
  })

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const initial = user?.nome?.charAt(0)?.toUpperCase() ?? 'A'

  return (
    <header className="flex h-14 items-center justify-between border-b bg-card/80 backdrop-blur-sm border-border px-4 lg:px-6 shrink-0">
      {/* Left: mobile menu + search */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden h-9 w-9"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Search trigger */}
        <button
          className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground h-9 px-3 w-52 lg:w-64 rounded-lg border border-input bg-background/50 hover:bg-background hover:border-primary/30 transition-all duration-150"
          onClick={openCommandPalette}
        >
          <Search className="h-3.5 w-3.5 text-muted-foreground/70" />
          <span className="flex-1 text-left text-[13px]">Cerca...</span>
          <kbd className="hidden lg:inline-flex h-5 items-center rounded-md border bg-muted/60 px-1.5 font-mono text-[10px] font-medium text-muted-foreground/70">
            {navigator.platform?.includes('Mac') ? '⌘' : 'Ctrl+'}K
          </kbd>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="sm:hidden h-9 w-9"
          onClick={openCommandPalette}
        >
          <Search className="h-5 w-5" />
        </Button>

        {vapiConfig?.vapi_phone_number && (
          <div className="hidden md:flex items-center gap-1.5 h-9 px-3 rounded-lg bg-primary/8 border border-primary/15 text-[13px] text-primary/80">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium tabular-nums">{vapiConfig.vapi_phone_number}</span>
          </div>
        )}
      </div>

      {/* Right: notifications + avatar */}
      <div className="flex items-center gap-1">
        <NotificationPanel />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 pl-2 h-9">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                {initial}
              </div>
              <span className="hidden text-[13px] font-medium text-foreground/80 sm:inline-block">
                {user?.nome ?? 'Amministratore'}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => navigate('/profilo')}>
              <User className="mr-2 h-4 w-4" />
              Profilo
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DarkModeToggle />
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-red-600">
              <LogOut className="mr-2 h-4 w-4" />
              Esci
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
