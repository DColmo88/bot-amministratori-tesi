import { useNavigate } from 'react-router-dom'
import { Bell, AlertTriangle, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useUiStore } from '@/stores/uiStore'
import {
  useNotifications,
  markAllEmergenciesRead,
  markEmergencyRead,
} from '@/hooks/useNotifications'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { useQueryClient } from '@tanstack/react-query'

export default function NotificationPanel() {
  const { notificationPanelOpen, toggleNotificationPanel, closeNotificationPanel } =
    useUiStore()
  const { unread, count } = useNotifications()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const handleMarkAllRead = () => {
    markAllEmergenciesRead(unread.map((c) => c.id))
    queryClient.invalidateQueries({ queryKey: ['conversazioni'] })
    closeNotificationPanel()
  }

  const handleItemClick = (id: string) => {
    markEmergencyRead(id)
    navigate(`/segnalazioni/${id}`)
    closeNotificationPanel()
  }

  return (
    <Popover open={notificationPanelOpen} onOpenChange={(open) => !open && closeNotificationPanel()}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          onClick={toggleNotificationPanel}
        >
          <Bell className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none">
              {count > 9 ? '9+' : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold text-sm">Notifiche emergenze</h3>
          {count > 0 && (
            <span className="text-xs text-muted-foreground">
              {count} non lette
            </span>
          )}
        </div>

        <ScrollArea className="max-h-80">
          {unread.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <Bell className="h-8 w-8 text-gray-200 mb-2" />
              <p className="text-sm text-muted-foreground">
                Nessuna emergenza non letta
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {unread.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => handleItemClick(conv.id)}
                  className="flex w-full items-start gap-3 p-3 text-left hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {conv.descrizione_sintetica ||
                        conv.testo_originale?.slice(0, 50) ||
                        'Chiamata telefonica'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {format(new Date(conv.creato_at), 'dd MMM HH:mm', {
                        locale: it,
                      })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>

        {unread.length > 0 && (
          <div className="border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
              Segna tutti come letti
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
