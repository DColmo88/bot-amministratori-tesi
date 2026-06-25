import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { Button } from '@/components/ui/button'
import { Bot, ArrowRight, X, Sparkles } from 'lucide-react'
import { useState } from 'react'

/**
 * Banner globale che appare quando l'utente non ha ancora configurato
 * il suo assistente Vapi. Guida l'utente verso la pagina di setup.
 * Non viene mostrato sulla pagina /assistente stessa.
 */
export default function SetupBanner() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('setup-banner-dismissed') === 'true'
  )

  // Non mostrare se: già configurato, no user, dismissed, o siamo sulla pagina assistente
  if (!user || user.vapi_configurato || dismissed || location.pathname === '/assistente') {
    return null
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.06] via-primary/[0.03] to-transparent p-4 sm:p-5 mb-6">
      {/* Decorative element */}
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-primary/[0.06] blur-2xl" />
      <div className="absolute -right-2 -bottom-8 h-20 w-20 rounded-full bg-primary/[0.04] blur-xl" />

      <div className="relative flex items-start gap-4">
        {/* Icon */}
        <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Bot className="h-5 w-5" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-3.5 w-3.5 text-primary sm:hidden" />
            <h3 className="text-sm font-semibold text-foreground">
              Configura il tuo assistente vocale
            </h3>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed max-w-xl">
            Per ricevere segnalazioni dai condomini, devi prima configurare e sincronizzare
            il tuo assistente AI con Vapi. Ci vogliono solo pochi minuti.
          </p>

          <div className="flex items-center gap-3 mt-3">
            <Button
              size="sm"
              onClick={() => navigate('/assistente')}
              className="shadow-sm"
            >
              Configura ora
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
            <span className="text-[11px] text-muted-foreground/60">
              Le segnalazioni saranno disponibili dopo la configurazione
            </span>
          </div>
        </div>

        {/* Dismiss button */}
        <button
          onClick={() => {
            setDismissed(true)
            localStorage.setItem('setup-banner-dismissed', 'true')
          }}
          className="shrink-0 rounded-lg p-1.5 text-muted-foreground/40 hover:text-muted-foreground hover:bg-muted/50 transition-colors"
          aria-label="Chiudi banner"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
