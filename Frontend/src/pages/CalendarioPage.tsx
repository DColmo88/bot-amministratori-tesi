import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  format,
  subDays,
  isToday,
  isYesterday,
  startOfDay,
} from 'date-fns'
import { it } from 'date-fns/locale'
import { useConversazioni } from '@/hooks/useConversazioni'
import { useCondomini } from '@/hooks/useCondomini'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import StatoBadge from '@/components/conversazioni/StatoBadge'
import UrgenzaBadge from '@/components/conversazioni/UrgenzaBadge'
import CategoriaBadge from '@/components/conversazioni/CategoriaBadge'
import EmptyState from '@/components/common/EmptyState'
import {
  urgenzaLabel,
  canaleLabel,
  URGENZE,
  cn,
} from '@/lib/utils'
import type { Urgenza, Conversazione } from '@/types'
import {
  Phone,
  MessageCircle,
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  Clock,
} from 'lucide-react'

function dayLabel(date: Date): string {
  if (isToday(date)) return 'Oggi'
  if (isYesterday(date)) return 'Ieri'
  return format(date, 'EEEE d MMMM', { locale: it })
}

interface DayGroup {
  date: Date
  label: string
  items: Conversazione[]
}

export default function CalendarioPage() {
  const { data } = useConversazioni({ page_size: 100 })
  const { data: condomini } = useCondomini()
  const navigate = useNavigate()

  const [daysBack, setDaysBack] = useState(5)
  const [urgenzaFilter, setUrgenzaFilter] = useState<Set<Urgenza>>(
    new Set(URGENZE)
  )
  const [condominioFilter, setCondominioFilter] = useState<string>('_all')

  const condominioMap = useMemo(() => {
    const map = new Map<string, string>()
    condomini?.forEach((c) => map.set(c.id, c.nome))
    return map
  }, [condomini])

  const toggleUrgenza = (u: Urgenza) => {
    setUrgenzaFilter((prev) => {
      const next = new Set(prev)
      if (next.has(u)) next.delete(u)
      else next.add(u)
      return next
    })
  }

  const dayGroups: DayGroup[] = useMemo(() => {
    if (!data?.items) return []

    const now = new Date()
    const cutoff = startOfDay(subDays(now, daysBack - 1))

    const filtered = data.items.filter((c) => {
      const d = new Date(c.creato_at)
      if (d < cutoff) return false
      if (c.urgenza && !urgenzaFilter.has(c.urgenza)) return false
      if (condominioFilter !== '_all' && c.condominio_id !== condominioFilter)
        return false
      return true
    })

    // Group by day
    const groups = new Map<string, Conversazione[]>()

    // Ensure all days are represented even if empty
    for (let i = 0; i < daysBack; i++) {
      const d = subDays(now, i)
      const key = format(d, 'yyyy-MM-dd')
      groups.set(key, [])
    }

    filtered.forEach((c) => {
      const key = format(new Date(c.creato_at), 'yyyy-MM-dd')
      const existing = groups.get(key)
      if (existing) existing.push(c)
    })

    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, items]) => {
        const date = new Date(key + 'T00:00:00')
        return {
          date,
          label: dayLabel(date),
          items: items.sort(
            (a, b) =>
              new Date(b.creato_at).getTime() - new Date(a.creato_at).getTime()
          ),
        }
      })
  }, [data, daysBack, urgenzaFilter, condominioFilter])

  const totalFiltered = dayGroups.reduce((sum, g) => sum + g.items.length, 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-foreground">Cronologia</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDaysBack((d) => Math.min(d + 5, 30))}
          >
            <ChevronLeft className="h-3.5 w-3.5 mr-1" />
            Più giorni
          </Button>
          <Badge variant="secondary" className="text-xs">
            Ultimi {daysBack} giorni
          </Badge>
          {daysBack > 5 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDaysBack(5)}
            >
              Ultimi 5
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-foreground">
              Urgenza:
            </span>
            {URGENZE.map((u) => (
              <Button
                key={u}
                size="sm"
                variant={urgenzaFilter.has(u) ? 'default' : 'outline'}
                className={cn(
                  'text-xs',
                  urgenzaFilter.has(u) &&
                    u === 'emergenza' &&
                    'bg-red-500 hover:bg-red-600',
                  urgenzaFilter.has(u) &&
                    u === 'alta' &&
                    'bg-orange-500 hover:bg-orange-600',
                  urgenzaFilter.has(u) &&
                    u === 'media' &&
                    'bg-yellow-500 hover:bg-yellow-600 text-gray-900',
                  urgenzaFilter.has(u) &&
                    u === 'bassa' &&
                    'bg-gray-400 hover:bg-gray-500'
                )}
                onClick={() => toggleUrgenza(u)}
              >
                {urgenzaLabel[u]}
              </Button>
            ))}

            <div className="h-6 w-px bg-border" />

            <Select
              value={condominioFilter}
              onValueChange={setCondominioFilter}
            >
              <SelectTrigger className="w-48 h-8">
                <SelectValue placeholder="Condominio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Tutti i condomini</SelectItem>
                {condomini?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span className="text-xs text-muted-foreground ml-auto">
              {totalFiltered} segnalazioni
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Day groups */}
      {totalFiltered === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-12 w-12" />}
          title="Nessuna segnalazione nel periodo"
          description="Prova ad estendere il periodo o a modificare i filtri per vedere più risultati."
          action={{ label: 'Mostra ultimi 15 giorni', onClick: () => setDaysBack(15) }}
        />
      ) : (
        <div className="space-y-6">
          {dayGroups.map((group) => (
            <div key={group.label}>
              {/* Day header */}
              <div className="flex items-center gap-3 mb-3">
                <div
                  className={cn(
                    'flex items-center gap-2 text-sm font-semibold',
                    isToday(group.date)
                      ? 'text-primary'
                      : 'text-foreground'
                  )}
                >
                  <CalendarDays className="h-4 w-4" />
                  {group.label}
                </div>
                {group.items.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {group.items.length}
                  </Badge>
                )}
                <div className="flex-1 h-px bg-border" />
              </div>

              {group.items.length === 0 ? (
                <p className="text-sm text-muted-foreground pl-6 py-2">
                  Nessuna segnalazione
                </p>
              ) : (
                <div className="space-y-2 pl-1">
                  {group.items.map((conv) => (
                    <button
                      key={conv.id}
                      onClick={() => navigate(`/segnalazioni/${conv.id}`)}
                      className={cn(
                        'group flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left hover:bg-muted/50 hover:border-primary/20 hover:shadow-sm transition-all duration-100',
                        conv.emergenza_flag &&
                          'border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-950/30'
                      )}
                    >
                      {/* Time */}
                      <div className="flex flex-col items-center shrink-0 w-12">
                        <Clock className="h-3 w-3 text-muted-foreground mb-0.5" />
                        <span className="text-xs font-mono font-medium text-muted-foreground">
                          {format(new Date(conv.creato_at), 'HH:mm')}
                        </span>
                      </div>

                      {/* Channel icon */}
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                        {conv.canale === 'whatsapp' ? (
                          <MessageCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <Phone className="h-4 w-4 text-blue-600" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate group-hover:text-primary transition-colors">
                          {conv.descrizione_sintetica ||
                            conv.testo_originale?.slice(0, 80) ||
                            'Chiamata telefonica'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {canaleLabel[conv.canale]}
                          {conv.condominio_id &&
                          condominioMap.get(conv.condominio_id)
                            ? ` · ${condominioMap.get(conv.condominio_id)}`
                            : ''}
                        </p>
                      </div>

                      {/* Emergency flag */}
                      {conv.emergenza_flag && (
                        <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
                      )}

                      {/* Badges */}
                      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                        {conv.categoria && (
                          <CategoriaBadge categoria={conv.categoria} />
                        )}
                        {conv.urgenza && (
                          <UrgenzaBadge urgenza={conv.urgenza} />
                        )}
                        <StatoBadge stato={conv.stato} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
