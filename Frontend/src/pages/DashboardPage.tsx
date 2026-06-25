import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useConversazioni } from '@/hooks/useConversazioni'
import { useAuthStore } from '@/stores/authStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import StatoBadge from '@/components/conversazioni/StatoBadge'
import UrgenzaBadge from '@/components/conversazioni/UrgenzaBadge'
import EmptyState from '@/components/common/EmptyState'
import {
  categoriaLabel,
  statoLabel,
  canaleLabel,
} from '@/lib/utils'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import {
  AlertTriangle,
  MessageSquareWarning,
  Clock,
  CheckCircle2,
  Phone,
  MessageCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Building2,
  Bot,
  ArrowRight,
  Wrench,
  CircleDot,
} from 'lucide-react'
import {
  format,
  isToday,
  isThisMonth,
  isThisWeek,
  subWeeks,
  isWithinInterval,
  startOfWeek,
  endOfWeek,
} from 'date-fns'
import { it } from 'date-fns/locale'
import type { Categoria, Stato, Conversazione } from '@/types'

const STATO_COLORS: Record<Stato, string> = {
  nuovo: '#3b82f6',
  in_attesa: '#f59e0b',
  assegnato: '#6366f1',
  chiuso: '#94a3b8',
}

const CHART_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#94a3b8']

export default function DashboardPage() {
  const { data, isLoading } = useConversazioni({ page_size: 100 })
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const items = useMemo(() => data?.items ?? [], [data])

  const now = useMemo(() => new Date(), [])
  const lastWeekStart = useMemo(() => startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }), [now])
  const lastWeekEnd = useMemo(() => endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }), [now])

  const stats = useMemo(() => {
    const oggi = items.filter((c) => isToday(new Date(c.creato_at))).length
    const emergenzeAttive = items.filter(
      (c) => c.emergenza_flag && c.stato !== 'chiuso'
    ).length
    const inAttesa = items.filter(
      (c) => c.stato === 'nuovo' || c.stato === 'in_attesa'
    ).length
    const chiuseMese = items.filter(
      (c) => c.stato === 'chiuso' && isThisMonth(new Date(c.creato_at))
    ).length

    const thisWeekCount = items.filter((c) =>
      isThisWeek(new Date(c.creato_at), { weekStartsOn: 1 })
    ).length
    const lastWeekCount = items.filter((c) =>
      isWithinInterval(new Date(c.creato_at), {
        start: lastWeekStart,
        end: lastWeekEnd,
      })
    ).length
    const weekTrend = thisWeekCount - lastWeekCount

    return { oggi, emergenzeAttive, inAttesa, chiuseMese, weekTrend }
  }, [items, lastWeekStart, lastWeekEnd])

  const categoriaData = useMemo(() => {
    const counts: Record<string, number> = {}
    items.forEach((c) => {
      const cat = c.categoria ?? 'altro'
      counts[cat] = (counts[cat] ?? 0) + 1
    })
    return Object.entries(counts)
      .map(([key, value]) => ({
        name: categoriaLabel[key as Categoria] ?? key,
        value,
      }))
      .sort((a, b) => b.value - a.value)
  }, [items])

  const statoData = useMemo(() => {
    const counts: Record<string, number> = {}
    items.forEach((c) => {
      counts[c.stato] = (counts[c.stato] ?? 0) + 1
    })
    return Object.entries(counts).map(([key, value]) => ({
      name: statoLabel[key as Stato] ?? key,
      value,
      color: STATO_COLORS[key as Stato] ?? '#94a3b8',
    }))
  }, [items])

  const latestItems = useMemo(
    () =>
      [...items]
        .sort(
          (a, b) =>
            new Date(b.creato_at).getTime() - new Date(a.creato_at).getTime()
        )
        .slice(0, 5),
    [items]
  )

  const greeting = useMemo(() => {
    const hour = now.getHours()
    if (hour < 12) return 'Buongiorno'
    if (hour < 18) return 'Buon pomeriggio'
    return 'Buonasera'
  }, [now])

  const firstName = user?.nome?.split(' ')[0] ?? ''

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {format(now, "EEEE d MMMM yyyy", { locale: it })}
          </p>
        </div>
        <div className="hidden sm:flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/condomini')}
          >
            <Building2 className="mr-1.5 h-3.5 w-3.5" />
            Condomini
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/assistente')}
          >
            <Bot className="mr-1.5 h-3.5 w-3.5" />
            Assistente
          </Button>
        </div>
      </div>

      {/* Onboarding: show setup steps when vapi is not configured */}
      {!user?.vapi_configurato ? (
        <OnboardingCard navigate={navigate} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-14 w-14" />}
          title="Nessuna segnalazione ancora"
          description="Le segnalazioni dai condomini appariranno qui non appena i residenti chiamano o inviano un messaggio."
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Segnalazioni oggi"
              value={stats.oggi}
              icon={<MessageSquareWarning className="h-5 w-5" />}
              accentClass="kpi-icon-blue"
              accentColor="hsl(221, 83%, 53%)"
              trend={stats.weekTrend}
              trendLabel="vs settimana scorsa"
              onClick={() => navigate('/calendario')}
            />
            <KpiCard
              title="Emergenze attive"
              value={stats.emergenzeAttive}
              icon={<AlertTriangle className="h-5 w-5" />}
              accentClass="kpi-icon-red"
              accentColor="hsl(0, 72%, 51%)"
              highlight={stats.emergenzeAttive > 0}
              onClick={() => navigate('/segnalazioni?urgenza=emergenza')}
            />
            <KpiCard
              title="In attesa"
              value={stats.inAttesa}
              icon={<Clock className="h-5 w-5" />}
              accentClass="kpi-icon-amber"
              accentColor="hsl(38, 92%, 50%)"
              onClick={() => navigate('/segnalazioni?stato=nuovo')}
            />
            <KpiCard
              title="Chiuse questo mese"
              value={stats.chiuseMese}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accentClass="kpi-icon-emerald"
              accentColor="hsl(142, 71%, 45%)"
            />
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Per Categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={categoriaData} barSize={32}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      angle={-20}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      width={30}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '0.5rem',
                        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
                        fontSize: '13px',
                      }}
                    />
                    <Bar
                      dataKey="value"
                      radius={[6, 6, 0, 0]}
                    >
                      {categoriaData.map((_, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Per Stato</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={statoData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({
                        name,
                        percent,
                      }: {
                        name?: string
                        percent?: number
                      }) => `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`}
                      outerRadius={90}
                      innerRadius={50}
                      paddingAngle={3}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {statoData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '0.5rem',
                        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
                        fontSize: '13px',
                      }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: '13px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Latest Reports */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Ultimi arrivi</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground hover:text-primary"
                onClick={() => navigate('/segnalazioni')}
              >
                Vedi tutte
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent>
              {latestItems.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nessuna segnalazione trovata
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {latestItems.map((conv) => (
                    <LatestItem
                      key={conv.id}
                      conv={conv}
                      onClick={() => navigate(`/segnalazioni/${conv.id}`)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function KpiCard({
  title,
  value,
  icon,
  accentClass,
  accentColor,
  highlight,
  trend,
  trendLabel,
  onClick,
}: {
  title: string
  value: number
  icon: React.ReactNode
  accentClass: string
  accentColor: string
  highlight?: boolean
  trend?: number
  trendLabel?: string
  onClick?: () => void
}) {
  return (
    <Card
      className={`stat-card card-interactive ${onClick ? 'cursor-pointer' : ''} ${highlight ? 'border-red-300 dark:border-red-800' : ''}`}
      style={{ '--stat-accent': accentColor } as React.CSSProperties}
      onClick={onClick}
    >
      <CardContent className="flex items-start gap-4 p-5">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg shrink-0 ${accentClass}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground leading-tight">{title}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-2xl font-bold text-foreground tabular-nums">
              {value}
            </p>
            {trend !== undefined && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                  trend > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : trend < 0
                    ? 'text-red-500 dark:text-red-400'
                    : 'text-muted-foreground'
                }`}
              >
                {trend > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : trend < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {trend > 0 ? '+' : ''}
                {trend}
              </span>
            )}
          </div>
          {trendLabel && (
            <p className="text-[11px] text-muted-foreground/60 mt-0.5">{trendLabel}</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function LatestItem({
  conv,
  onClick,
}: {
  conv: Conversazione
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 py-3 text-left hover:bg-muted/30 -mx-1 px-1 rounded-lg transition-colors duration-100"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted/60 shrink-0">
        {conv.canale === 'whatsapp' ? (
          <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Phone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
          {conv.descrizione_sintetica ||
            conv.testo_originale ||
            'Chiamata telefonica'}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {canaleLabel[conv.canale]} &middot;{' '}
          {format(new Date(conv.creato_at), 'dd MMM HH:mm', { locale: it })}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {conv.urgenza && <UrgenzaBadge urgenza={conv.urgenza} />}
        <StatoBadge stato={conv.stato} />
      </div>
    </button>
  )
}

const SETUP_STEPS = [
  {
    step: 1,
    title: 'Aggiungi i condomini',
    description: 'Inserisci i condomini che gestisci con indirizzo e informazioni utili.',
    icon: Building2,
    href: '/condomini',
    cta: 'Vai ai condomini',
  },
  {
    step: 2,
    title: 'Registra i professionisti',
    description: 'Aggiungi idraulici, elettricisti e altri tecnici di riferimento.',
    icon: Wrench,
    href: '/professionisti',
    cta: 'Vai ai professionisti',
  },
  {
    step: 3,
    title: 'Configura e sincronizza l\'assistente',
    description: 'Personalizza il comportamento del bot vocale e sincronizzalo con Vapi.',
    icon: Bot,
    href: '/assistente',
    cta: 'Configura assistente',
    primary: true,
  },
]

function OnboardingCard({ navigate }: { navigate: (path: string) => void }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-gradient-to-br from-primary/[0.04] to-transparent pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CircleDot className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">
              Inizia la configurazione
            </CardTitle>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Completa questi passaggi per attivare il sistema di segnalazioni
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="space-y-1">
          {SETUP_STEPS.map((step) => (
            <button
              key={step.step}
              onClick={() => navigate(step.href)}
              className="group flex w-full items-center gap-4 rounded-lg p-3 text-left hover:bg-muted/50 transition-colors"
            >
              {/* Step number */}
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-primary/20 text-xs font-bold text-primary/60 group-hover:border-primary/40 group-hover:text-primary transition-colors">
                {step.step}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                  {step.title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {step.description}
                </p>
              </div>

              {/* Arrow */}
              <ArrowRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
