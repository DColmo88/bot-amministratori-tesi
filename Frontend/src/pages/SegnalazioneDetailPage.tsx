import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  useConversazione,
  useUpdateStato,
  useRiprocessa,
} from '@/hooks/useConversazioni'
import { useProfessionisti } from '@/hooks/useProfessionisti'
import { useCondomini } from '@/hooks/useCondomini'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import StatoBadge from '@/components/conversazioni/StatoBadge'
import UrgenzaBadge from '@/components/conversazioni/UrgenzaBadge'
import CategoriaBadge from '@/components/conversazioni/CategoriaBadge'
import TranscriptModal from '@/components/conversazioni/TranscriptModal'
import AssegnaModal from '@/components/conversazioni/AssegnaModal'
import {
  TRANSIZIONI,
  statoLabel,
  canaleLabel,
  areaFisicaLabel,
  categoriaLabel,
} from '@/lib/utils'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import ActivityTimeline from '@/components/conversazioni/ActivityTimeline'
import InternalNotes from '@/components/conversazioni/InternalNotes'
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  AlertTriangle,
  User,
  Building2,
  Clock,
  MapPin,
  History,
  StickyNote,
  RefreshCw,
  TriangleAlert,
  BellOff,
  Bell,
  CheckCircle2,
  XCircle,
  MinusCircle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import type { Stato } from '@/types'

export default function SegnalazioneDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: conv, isLoading } = useConversazione(id!)
  const updateStato = useUpdateStato()
  const { data: professionisti } = useProfessionisti()
  const { data: condomini } = useCondomini()

  const riprocessa = useRiprocessa()

  const [transcriptOpen, setTranscriptOpen] = useState(false)
  const [assegnaOpen, setAssegnaOpen] = useState(false)
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false)

  const handleStatoChange = (newStato: Stato) => {
    if (!conv) return
    if (newStato === 'chiuso') {
      setConfirmCloseOpen(true)
      return
    }
    updateStato.mutate({ id: conv.id, data: { stato: newStato } })
  }

  const handleConfirmClose = () => {
    if (!conv) return
    updateStato.mutate({ id: conv.id, data: { stato: 'chiuso' } })
    setConfirmCloseOpen(false)
  }

  const assignedProf = professionisti?.find(
    (p) => p.id === conv?.professionista_id
  )

  const condominio = condomini?.find((c) => c.id === conv?.condominio_id)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (!conv) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-muted-foreground">Segnalazione non trovata</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => navigate('/segnalazioni')}
        >
          Torna alle segnalazioni
        </Button>
      </div>
    )
  }

  const nextStates = TRANSIZIONI[conv.stato]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/segnalazioni')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">
            Dettaglio Segnalazione
          </h1>
          <p className="text-sm text-muted-foreground">
            {format(new Date(conv.creato_at), "dd MMMM yyyy 'alle' HH:mm", {
              locale: it,
            })}
          </p>
        </div>
        {conv.emergenza_flag && (
          <div className="flex items-center gap-1 rounded-lg bg-red-100 dark:bg-red-900/40 px-3 py-1.5 text-sm font-semibold text-red-700 dark:text-red-300">
            <AlertTriangle className="h-4 w-4" />
            EMERGENZA
          </div>
        )}
      </div>

      {/* Banner errore pipeline */}
      {conv.errore_pipeline && (
        <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/30 px-4 py-3">
          <TriangleAlert className="h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">
              Errore nella pipeline AI
            </p>
            <p className="text-xs text-orange-700 dark:text-orange-400 mt-0.5">
              {conv.errore_pipeline}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 border-orange-300 text-orange-700 hover:bg-orange-100 dark:border-orange-700 dark:text-orange-300"
            disabled={riprocessa.isPending}
            onClick={() => riprocessa.mutate(conv.id)}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${riprocessa.isPending ? 'animate-spin' : ''}`} />
            {riprocessa.isPending ? 'Riprocessando...' : 'Riprocessa'}
          </Button>
        </div>
      )}

      {/* Banner notifica non inviata */}
      {conv.notifica_inviata === false && !conv.errore_pipeline && (
        <div className="flex items-center gap-3 rounded-lg border border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30 px-4 py-3">
          <BellOff className="h-5 w-5 shrink-0 text-yellow-600 dark:text-yellow-400" />
          <p className="text-sm text-yellow-800 dark:text-yellow-300">
            <span className="font-semibold">Notifica SMS non inviata.</span>{' '}
            La classificazione è avvenuta correttamente, ma l'invio SMS non è riuscito.
            Puoi assegnare manualmente un professionista dalla sezione a destra.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left Column - Info */}
        <div className="lg:col-span-3 space-y-4">
          {/* Classification */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Classificazione AI</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <InfoRow label="Categoria">
                  {conv.categoria ? (
                    <CategoriaBadge categoria={conv.categoria} />
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      Non classificata
                    </span>
                  )}
                </InfoRow>
                <InfoRow label="Urgenza">
                  {conv.urgenza ? (
                    <UrgenzaBadge urgenza={conv.urgenza} showIcon />
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      Non valutata
                    </span>
                  )}
                </InfoRow>
                <InfoRow label="Area Fisica">
                  {conv.area_fisica ? (
                    <span className="text-sm flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {areaFisicaLabel[conv.area_fisica]}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-sm">-</span>
                  )}
                </InfoRow>
                <InfoRow label="Richiede intervento">
                  <span className="text-sm">
                    {conv.richiede_intervento === true
                      ? 'Si'
                      : conv.richiede_intervento === false
                      ? 'No'
                      : '-'}
                  </span>
                </InfoRow>
              </div>

              {conv.descrizione_sintetica && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Descrizione Sintetica
                    </p>
                    <p className="text-sm text-foreground">
                      {conv.descrizione_sintetica}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Channel & Source */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                {conv.canale === 'whatsapp' ? (
                  <MessageCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <Phone className="h-4 w-4 text-blue-600" />
                )}
                {canaleLabel[conv.canale]}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="Numero mittente">
                <span className="text-sm font-mono">
                  {conv.numero_mittente}
                </span>
              </InfoRow>

              {conv.testo_originale && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Testo Originale
                  </p>
                  <div className="rounded-lg bg-muted p-3 text-sm text-foreground/80 whitespace-pre-wrap">
                    {conv.testo_originale}
                  </div>
                </div>
              )}

              {conv.trascrizione && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Trascrizione
                  </p>
                  <div className="rounded-lg bg-muted p-3 text-sm text-foreground/80">
                    {conv.trascrizione.length > 300 ? (
                      <>
                        {conv.trascrizione.slice(0, 300)}...
                        <Button
                          variant="link"
                          size="sm"
                          className="ml-1 p-0 h-auto"
                          onClick={() => setTranscriptOpen(true)}
                        >
                          Leggi tutto
                        </Button>
                      </>
                    ) : (
                      <span className="whitespace-pre-wrap">{conv.trascrizione}</span>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4" />
                Cronologia
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline conv={conv} />
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Actions */}
        <div className="lg:col-span-2 space-y-4">
          {/* State */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Stato</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Attuale:</span>
                <StatoBadge stato={conv.stato} />
              </div>

              {nextStates.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Cambia stato:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {nextStates.map((s) => (
                      <Button
                        key={s}
                        variant="outline"
                        size="sm"
                        disabled={updateStato.isPending}
                        onClick={() => handleStatoChange(s)}
                      >
                        {statoLabel[s]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {conv.assegnato_at && (
                <InfoRow label="Assegnato il">
                  <span className="text-sm flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {format(
                      new Date(conv.assegnato_at),
                      'dd/MM/yyyy HH:mm',
                      { locale: it }
                    )}
                  </span>
                </InfoRow>
              )}

              {conv.chiuso_at && (
                <InfoRow label="Chiuso il">
                  <span className="text-sm flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {format(new Date(conv.chiuso_at), 'dd/MM/yyyy HH:mm', {
                      locale: it,
                    })}
                  </span>
                </InfoRow>
              )}
            </CardContent>
          </Card>

          {/* SMS Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4" />
                Notifiche SMS
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <SmsNotificaRow
                label="Amministratore"
                stato={conv.notifica_admin_inviata}
              />
              <SmsNotificaRow
                label="Professionista"
                stato={conv.notifica_professionista_inviata}
              />
            </CardContent>
          </Card>

          {/* Professional */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" />
                Professionista
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {assignedProf ? (
                <div className="rounded-lg border p-3 space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {assignedProf.nome}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {categoriaLabel[assignedProf.categoria]}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono">
                    {assignedProf.telefono}
                  </p>
                  {assignedProf.zona && (
                    <p className="text-xs text-muted-foreground">
                      Zona: {assignedProf.zona}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nessun professionista assegnato
                </p>
              )}

              {conv.stato !== 'chiuso' && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setAssegnaOpen(true)}
                >
                  {assignedProf
                    ? 'Cambia Professionista'
                    : 'Assegna Professionista'}
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Condominium */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Condominio
              </CardTitle>
            </CardHeader>
            <CardContent>
              {condominio ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {condominio.nome}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {condominio.indirizzo}
                  </p>
                  {condominio.note && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {condominio.note}
                    </p>
                  )}
                </div>
              ) : conv.condominio_id ? (
                <p className="text-sm text-muted-foreground">
                  Condominio non identificato
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nessun condominio associato
                </p>
              )}
            </CardContent>
          </Card>

          {/* Internal Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <StickyNote className="h-4 w-4" />
                Note Interne
              </CardTitle>
            </CardHeader>
            <CardContent>
              <InternalNotes convId={conv.id} initialNotes={conv.note_interne ?? null} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modals */}
      {conv.trascrizione && (
        <TranscriptModal
          open={transcriptOpen}
          onClose={() => setTranscriptOpen(false)}
          title="Trascrizione Completa"
          content={conv.trascrizione}
        />
      )}

      <AssegnaModal
        open={assegnaOpen}
        onClose={() => setAssegnaOpen(false)}
        conversazioneId={conv.id}
        categoriaConsigliata={conv.categoria}
      />

      {/* Conferma chiusura */}
      <Dialog open={confirmCloseOpen} onOpenChange={setConfirmCloseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chiudi segnalazione</DialogTitle>
            <DialogDescription>
              Una volta chiusa, la segnalazione non potrà essere riaperta.
              Sei sicuro di voler procedere?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCloseOpen(false)}>
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmClose}
              disabled={updateStato.isPending}
            >
              {updateStato.isPending ? 'Chiudendo...' : 'Chiudi segnalazione'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function InfoRow({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-0.5">
        {label}
      </p>
      {children}
    </div>
  )
}

function SmsNotificaRow({
  label,
  stato,
}: {
  label: string
  stato: boolean | null | undefined
}) {
  if (stato === true) {
    return (
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          Inviato
        </span>
      </div>
    )
  }
  if (stato === false) {
    return (
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="flex items-center gap-1 text-sm font-medium text-red-600 dark:text-red-400">
          <XCircle className="h-4 w-4" />
          Fallito
        </span>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1 text-sm text-muted-foreground">
        <MinusCircle className="h-4 w-4" />
        Non previsto
      </span>
    </div>
  )
}
