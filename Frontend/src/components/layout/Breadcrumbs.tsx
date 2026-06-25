import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'

const routeLabels: Record<string, string> = {
  segnalazioni: 'Segnalazioni',
  calendario: 'Calendario',
  condomini: 'Condomini',
  professionisti: 'Professionisti',
  assistente: 'Assistente Vocale',
  profilo: 'Profilo',
}

const UUID_REGEX = /^[0-9a-f-]{8,}$/i

export default function Breadcrumbs() {
  const { pathname } = useLocation()

  const segments = pathname.split('/').filter(Boolean)

  if (segments.length === 0) return null

  type Crumb = { label: string; to?: string }
  const crumbs: Crumb[] = [{ label: 'Home', to: '/' }]

  segments.forEach((seg, i) => {
    const isLast = i === segments.length - 1
    const path = '/' + segments.slice(0, i + 1).join('/')

    let label: string
    if (UUID_REGEX.test(seg)) {
      label = `Dettaglio #${seg.slice(0, 8)}`
    } else {
      label = routeLabels[seg] ?? seg
    }

    crumbs.push({ label, to: isLast ? undefined : path })
  })

  return (
    <nav className="hidden lg:flex items-center gap-1 mb-4 text-sm text-muted-foreground">
      {crumbs.map((crumb, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />}
          {crumb.to ? (
            <Link
              to={crumb.to}
              className="flex items-center gap-1 hover:text-foreground transition-colors"
            >
              {i === 0 && <Home className="h-3.5 w-3.5" />}
              {i > 0 && crumb.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground">{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
