import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useConversazioni, useUpdateStato } from '@/hooks/useConversazioni'
import { useCondomini } from '@/hooks/useCondomini'
import { useProfessionisti } from '@/hooks/useProfessionisti'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import StatoBadge from '@/components/conversazioni/StatoBadge'
import UrgenzaBadge from '@/components/conversazioni/UrgenzaBadge'
import CategoriaBadge from '@/components/conversazioni/CategoriaBadge'
import FilterChip from '@/components/common/FilterChip'
import EmptyState from '@/components/common/EmptyState'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  statoLabel,
  urgenzaLabel,
  categoriaLabel,
  canaleLabel,
  CATEGORIE,
  URGENZE,
  STATI,
  cn,
} from '@/lib/utils'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import {
  Phone,
  MessageCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Filter,
  X,
  User,
  CheckCircle2,
  ArrowUpDown,
  TriangleAlert,
  BellOff,
} from 'lucide-react'
import type {
  ConversazioniFilters,
  Stato,
  Urgenza,
  Categoria,
} from '@/types'

const URGENZA_ORDER: Record<Urgenza, number> = {
  emergenza: 0,
  alta: 1,
  media: 2,
  bassa: 3,
}

export default function SegnalazioniPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const updateStato = useUpdateStato()

  const filters: ConversazioniFilters = useMemo(
    () => ({
      stato: (searchParams.get('stato') as Stato) || undefined,
      urgenza: (searchParams.get('urgenza') as Urgenza) || undefined,
      categoria: (searchParams.get('categoria') as Categoria) || undefined,
      condominio_id: searchParams.get('condominio_id') || undefined,
      emergenza_flag: searchParams.get('emergenza_flag')
        ? searchParams.get('emergenza_flag') === 'true'
        : undefined,
      data_da: searchParams.get('data_da') || undefined,
      data_a: searchParams.get('data_a') || undefined,
      page: parseInt(searchParams.get('page') || '1'),
      page_size: 20,
    }),
    [searchParams]
  )

  const { data, isLoading } = useConversazioni(filters)
  const { data: condomini } = useCondomini()
  const { data: professionisti } = useProfessionisti()

  const condominioMap = useMemo(() => {
    const map = new Map<string, string>()
    condomini?.forEach((c) => map.set(c.id, c.nome))
    return map
  }, [condomini])

  const professionistaMap = useMemo(() => {
    const map = new Map<string, string>()
    professionisti?.forEach((p) => map.set(p.id, p.nome))
    return map
  }, [professionisti])

  const setFilter = (key: string, value: string | undefined) => {
    const params = new URLSearchParams(searchParams)
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    if (key !== 'page') params.set('page', '1')
    setSearchParams(params)
  }

  const clearFilters = () => {
    setSearchParams({})
  }

  const [filtersOpen, setFiltersOpen] = useState(false)
  const sortBy = searchParams.get('sort') ?? 'creato_at_desc'
  const setSortBy = (val: string) => setFilter('sort', val === 'creato_at_desc' ? undefined : val)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const hasActiveFilters =
    filters.stato ||
    filters.urgenza ||
    filters.categoria ||
    filters.condominio_id ||
    filters.emergenza_flag !== undefined ||
    filters.data_da ||
    filters.data_a

  const activeFilterCount = [
    filters.stato,
    filters.urgenza,
    filters.categoria,
    filters.condominio_id,
    filters.emergenza_flag !== undefined ? 'e' : undefined,
    filters.data_da,
    filters.data_a,
  ].filter(Boolean).length

  const sortedItems = useMemo(() => {
    const items = [...(data?.items ?? [])]
    if (sortBy === 'creato_at_asc') {
      return items.sort(
        (a, b) =>
          new Date(a.creato_at).getTime() - new Date(b.creato_at).getTime()
      )
    }
    if (sortBy === 'urgenza_desc') {
      return items.sort((a, b) => {
        const aOrder = a.urgenza ? URGENZA_ORDER[a.urgenza] : 99
        const bOrder = b.urgenza ? URGENZA_ORDER[b.urgenza] : 99
        return aOrder - bOrder
      })
    }
    // default: creato_at_desc
    return items.sort(
      (a, b) =>
        new Date(b.creato_at).getTime() - new Date(a.creato_at).getTime()
    )
  }, [data, sortBy])

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const selectAll = () => {
    setSelectedIds(new Set(sortedItems.map((c) => c.id)))
  }

  const clearSelection = () => setSelectedIds(new Set())

  const bulkCloseAll = async () => {
    await Promise.all(
      Array.from(selectedIds).map((id) =>
        updateStato.mutateAsync({ id, data: { stato: 'chiuso' } })
      )
    )
    clearSelection()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-2xl font-bold text-foreground">
          Segnalazioni
        </h1>
        <div className="flex items-center gap-2">
          {data && (
            <p className="text-sm text-muted-foreground">{data.total} risultati</p>
          )}
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <ArrowUpDown className="h-3 w-3 mr-1.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="creato_at_desc">Più recenti</SelectItem>
              <SelectItem value="creato_at_asc">Più vecchi</SelectItem>
              <SelectItem value="urgenza_desc">Per urgenza</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          {/* Mobile toggle */}
          <button
            className="flex w-full items-center justify-between sm:hidden mb-2"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Filter className="h-4 w-4" />
              Filtri
              {activeFilterCount > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                  {activeFilterCount}
                </span>
              )}
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-gray-500 transition-transform',
                filtersOpen && 'rotate-180'
              )}
            />
          </button>
          <div
            className={cn(
              'grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6',
              !filtersOpen && 'hidden sm:grid'
            )}
          >
            <div>
              <Label className="text-xs">Stato</Label>
              <Select
                value={filters.stato ?? '_all'}
                onValueChange={(v) =>
                  setFilter('stato', v === '_all' ? undefined : v)
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tutti" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Tutti</SelectItem>
                  {STATI.map((s) => (
                    <SelectItem key={s} value={s}>
                      {statoLabel[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Urgenza</Label>
              <Select
                value={filters.urgenza ?? '_all'}
                onValueChange={(v) =>
                  setFilter('urgenza', v === '_all' ? undefined : v)
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tutte" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Tutte</SelectItem>
                  {URGENZE.map((u) => (
                    <SelectItem key={u} value={u}>
                      {urgenzaLabel[u]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Categoria</Label>
              <Select
                value={filters.categoria ?? '_all'}
                onValueChange={(v) =>
                  setFilter('categoria', v === '_all' ? undefined : v)
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tutte" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Tutte</SelectItem>
                  {CATEGORIE.map((c) => (
                    <SelectItem key={c} value={c}>
                      {categoriaLabel[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Condominio</Label>
              <Select
                value={filters.condominio_id ?? '_all'}
                onValueChange={(v) =>
                  setFilter('condominio_id', v === '_all' ? undefined : v)
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Tutti" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Tutti</SelectItem>
                  {condomini?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Da</Label>
              <Input
                type="date"
                className="h-9"
                value={filters.data_da ?? ''}
                onChange={(e) =>
                  setFilter('data_da', e.target.value || undefined)
                }
              />
            </div>

            <div>
              <Label className="text-xs">A</Label>
              <Input
                type="date"
                className="h-9"
                value={filters.data_a ?? ''}
                onChange={(e) =>
                  setFilter('data_a', e.target.value || undefined)
                }
              />
            </div>
          </div>

          <div
            className={cn(
              'mt-3 flex items-center gap-2',
              !filtersOpen && 'hidden sm:flex'
            )}
          >
            <Button
              variant={filters.emergenza_flag ? 'destructive' : 'outline'}
              size="sm"
              onClick={() =>
                setFilter(
                  'emergenza_flag',
                  filters.emergenza_flag ? undefined : 'true'
                )
              }
            >
              <AlertTriangle className="mr-1 h-3.5 w-3.5" />
              Solo Emergenze
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="mr-1 h-3.5 w-3.5" />
                Resetta filtri
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Filtri attivi:</span>
          {filters.stato && (
            <FilterChip
              label={`Stato: ${statoLabel[filters.stato]}`}
              onRemove={() => setFilter('stato', undefined)}
            />
          )}
          {filters.urgenza && (
            <FilterChip
              label={`Urgenza: ${urgenzaLabel[filters.urgenza]}`}
              onRemove={() => setFilter('urgenza', undefined)}
            />
          )}
          {filters.categoria && (
            <FilterChip
              label={`Categoria: ${categoriaLabel[filters.categoria]}`}
              onRemove={() => setFilter('categoria', undefined)}
            />
          )}
          {filters.condominio_id &&
            condominioMap.get(filters.condominio_id) && (
              <FilterChip
                label={condominioMap.get(filters.condominio_id)!}
                onRemove={() => setFilter('condominio_id', undefined)}
              />
            )}
          {filters.emergenza_flag && (
            <FilterChip
              label="Solo Emergenze"
              onRemove={() => setFilter('emergenza_flag', undefined)}
              variant="destructive"
            />
          )}
          {(filters.data_da || filters.data_a) && (
            <FilterChip
              label={`${filters.data_da ?? '...'} → ${filters.data_a ?? '...'}`}
              onRemove={() => {
                setFilter('data_da', undefined)
                setFilter('data_a', undefined)
              }}
            />
          )}
        </div>
      )}

      {/* Bulk select header */}
      {sortedItems.length > 0 && !isLoading && (
        <div className="hidden sm:flex items-center gap-3 text-sm text-muted-foreground">
          <Checkbox
            checked={
              selectedIds.size > 0 &&
              selectedIds.size === sortedItems.length
            }
            onCheckedChange={(checked) =>
              checked ? selectAll() : clearSelection()
            }
          />
          <span>
            {selectedIds.size > 0
              ? `${selectedIds.size} selezionate`
              : 'Seleziona tutto'}
          </span>
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : sortedItems.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={<MessageCircle className="h-12 w-12" />}
              title={
                hasActiveFilters
                  ? 'Nessun risultato per i filtri selezionati'
                  : 'Nessuna segnalazione ricevuta'
              }
              description={
                hasActiveFilters
                  ? 'Prova a modificare o rimuovere alcuni filtri.'
                  : 'Le segnalazioni arriveranno automaticamente dai residenti via telefono o WhatsApp.'
              }
              action={
                hasActiveFilters
                  ? { label: 'Resetta filtri', onClick: clearFilters }
                  : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2">
            {sortedItems.map((conv) => (
              <div
                key={conv.id}
                className={cn(
                  'flex items-center gap-2 rounded-lg border bg-card transition-all duration-100',
                  conv.emergenza_flag && 'border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-950/30',
                  selectedIds.has(conv.id) && 'ring-2 ring-primary/40'
                )}
              >
                {/* Checkbox */}
                <div className="hidden sm:flex pl-3 shrink-0">
                  <Checkbox
                    checked={selectedIds.has(conv.id)}
                    onCheckedChange={() => toggleSelect(conv.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>

                <button
                  onClick={() => navigate(`/segnalazioni/${conv.id}`)}
                  className={cn(
                    'group flex flex-1 min-w-0 items-start gap-3 p-3 text-left hover:bg-muted/50 rounded-lg transition-colors',
                    conv.emergenza_flag && 'hover:bg-red-50 dark:hover:bg-red-950/30',
                    conv.stato === 'nuovo' && 'font-medium'
                  )}
                >
                  {/* Channel icon */}
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                    {conv.canale === 'whatsapp' ? (
                      <MessageCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <Phone className="h-4 w-4 text-blue-600" />
                    )}
                  </div>

                  {/* Main content */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground group-hover:text-primary transition-colors">
                      {conv.descrizione_sintetica ||
                        conv.testo_originale ||
                        'Chiamata telefonica'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {canaleLabel[conv.canale]}
                      {conv.condominio_id &&
                      condominioMap.get(conv.condominio_id)
                        ? ` · ${condominioMap.get(conv.condominio_id)}`
                        : ''}{' '}
                      ·{' '}
                      {format(new Date(conv.creato_at), 'dd/MM/yyyy HH:mm', {
                        locale: it,
                      })}
                    </p>
                    {conv.professionista_id &&
                      professionistaMap.get(conv.professionista_id) && (
                        <div className="flex items-center gap-1 mt-1 text-xs font-medium text-emerald-600">
                          <User className="h-3.5 w-3.5" />
                          Notificato:{' '}
                          {professionistaMap.get(conv.professionista_id)}
                        </div>
                      )}
                    {conv.errore_pipeline && (
                      <div className="flex items-center gap-1 mt-1 text-xs font-medium text-orange-600 dark:text-orange-400">
                        <TriangleAlert className="h-3.5 w-3.5" />
                        Errore pipeline AI
                      </div>
                    )}
                    {conv.notifica_inviata === false && !conv.errore_pipeline && (
                      <div className="flex items-center gap-1 mt-1 text-xs font-medium text-yellow-600 dark:text-yellow-400">
                        <BellOff className="h-3.5 w-3.5" />
                        SMS non inviato
                      </div>
                    )}
                    {/* Mobile badges */}
                    <div className="flex sm:hidden items-center gap-1.5 mt-1.5 flex-wrap">
                      {conv.urgenza && <UrgenzaBadge urgenza={conv.urgenza} />}
                      <StatoBadge stato={conv.stato} />
                    </div>
                  </div>

                  {/* Desktop badges */}
                  <div className="hidden sm:flex items-center gap-2 shrink-0">
                    {conv.categoria && (
                      <CategoriaBadge categoria={conv.categoria} />
                    )}
                    {conv.urgenza && (
                      <UrgenzaBadge urgenza={conv.urgenza} showIcon />
                    )}
                    <StatoBadge stato={conv.stato} />
                  </div>
                </button>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {data && data.pages > 1 && (
            <div className="flex items-center justify-center gap-2 py-4">
              <Button
                variant="outline"
                size="sm"
                disabled={data.page <= 1}
                onClick={() => setFilter('page', String(data.page - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Pagina {data.page} di {data.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={data.page >= data.pages}
                onClick={() => setFilter('page', String(data.page + 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Bulk action toolbar */}
      {selectedIds.size > 0 && (
        <div className="hidden sm:flex fixed bottom-20 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 items-center gap-3 rounded-full border bg-card shadow-lg px-4 py-2.5">
          <span className="text-sm font-medium text-foreground">
            {selectedIds.size} selezionate
          </span>
          <Button
            size="sm"
            onClick={bulkCloseAll}
            disabled={updateStato.isPending}
            className="rounded-full"
          >
            <CheckCircle2 className="h-4 w-4 mr-1.5" />
            Chiudi tutte
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={clearSelection}
            className="rounded-full"
          >
            Annulla
          </Button>
        </div>
      )}
    </div>
  )
}
