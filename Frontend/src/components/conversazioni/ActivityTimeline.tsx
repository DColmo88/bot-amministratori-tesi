import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { MessageCircle, Bot, User, CheckCircle2, AlertTriangle } from 'lucide-react'
import { canaleLabel, categoriaLabel, urgenzaLabel } from '@/lib/utils'
import type { Conversazione } from '@/types'
import { cn } from '@/lib/utils'

interface TimelineEvent {
  timestamp: string
  label: string
  icon: React.ReactNode
  dotColor: string
}

function buildTimeline(conv: Conversazione): TimelineEvent[] {
  const events: TimelineEvent[] = []

  events.push({
    timestamp: conv.creato_at,
    label: `Segnalazione ricevuta via ${canaleLabel[conv.canale]}`,
    icon: <MessageCircle className="h-3.5 w-3.5" />,
    dotColor: 'bg-blue-500',
  })

  if (conv.emergenza_flag) {
    events.push({
      timestamp: conv.creato_at,
      label: 'Segnalata come EMERGENZA',
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      dotColor: 'bg-red-500',
    })
  }

  if (conv.ai_elaborato && conv.categoria) {
    events.push({
      timestamp: conv.creato_at,
      label: `Classificata da AI: ${categoriaLabel[conv.categoria]}${
        conv.urgenza ? `, urgenza ${urgenzaLabel[conv.urgenza]}` : ''
      }`,
      icon: <Bot className="h-3.5 w-3.5" />,
      dotColor: 'bg-primary',
    })
  }

  if (conv.assegnato_at) {
    events.push({
      timestamp: conv.assegnato_at,
      label: 'Professionista assegnato',
      icon: <User className="h-3.5 w-3.5" />,
      dotColor: 'bg-green-500',
    })
  }

  if (conv.chiuso_at) {
    events.push({
      timestamp: conv.chiuso_at,
      label: 'Segnalazione chiusa',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      dotColor: 'bg-gray-400',
    })
  }

  return events.sort(
    (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  )
}

export default function ActivityTimeline({ conv }: { conv: Conversazione }) {
  const events = buildTimeline(conv)

  return (
    <div className="space-y-0">
      {events.map((event, i) => (
        <div key={i} className="flex gap-3">
          {/* Left: line + dot */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white',
                event.dotColor
              )}
            >
              {event.icon}
            </div>
            {i < events.length - 1 && (
              <div className="mt-1 mb-1 w-px flex-1 bg-border min-h-[16px]" />
            )}
          </div>

          {/* Right: content */}
          <div className="pb-4 pt-0.5">
            <p className="text-sm text-foreground">{event.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {format(new Date(event.timestamp), 'dd MMM yyyy · HH:mm', {
                locale: it,
              })}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
