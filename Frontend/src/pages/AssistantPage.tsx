import { useMemo, useState } from 'react'
import type { NotificaLivello } from '@/types'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getVapiConfig, updateVapiConfig, syncVapiAssistant } from '@/api/vapi'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Bot, Save, RefreshCw } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { getMe } from '@/api/me'

const NOTIFICA_LIVELLI: { value: NotificaLivello; label: string; description: string }[] = [
  {
    value: 'disabilitato',
    label: 'Disabilitato',
    description: 'Nessun SMS inviato per nessuna segnalazione.',
  },
  {
    value: 'solo_emergenze',
    label: 'Solo emergenze',
    description: 'SMS solo per segnalazioni classificate come emergenza.',
  },
  {
    value: 'alta_e_emergenze',
    label: 'Priorità alta ed emergenze',
    description: 'SMS per urgenza alta o emergenza.',
  },
  {
    value: 'tutte',
    label: 'Tutte le segnalazioni',
    description: 'SMS per ogni segnalazione ricevuta.',
  },
]

export default function AssistantPage() {
  const queryClient = useQueryClient()
  const { setUser } = useAuthStore()

  const { data: config, isLoading } = useQuery({
    queryKey: ['vapi-config'],
    queryFn: getVapiConfig,
  })

  const [systemPrompt, setSystemPrompt] = useState('')
  const [model, setModel] = useState('gpt-4.1-mini')
  const [numeroEmergenze, setNumeroEmergenze] = useState('')
  const [firstMessage, setFirstMessage] = useState('')
  const [endCallMessage, setEndCallMessage] = useState('')
  const [notificaLivello, setNotificaLivello] = useState<NotificaLivello>('solo_emergenze')

  // Sync form state when config loads (without useEffect + setState)
  const [lastConfigTs, setLastConfigTs] = useState<string | undefined>(undefined)
  const configTs = config?.aggiornato_at ?? config?.system_prompt
  if (config && configTs !== lastConfigTs) {
    setLastConfigTs(configTs)
    setSystemPrompt(config.system_prompt)
    setModel(config.model)
    setNumeroEmergenze(config.numero_emergenze || '')
    setFirstMessage(config.first_message)
    setEndCallMessage(config.end_call_message)
    setNotificaLivello(config.notifica_admin_livello)
  }

  // Derive hasChanges instead of tracking in state
  const hasChanges = useMemo(() => {
    if (!config) return false
    return (
      systemPrompt !== config.system_prompt ||
      model !== config.model ||
      numeroEmergenze !== (config.numero_emergenze || '') ||
      firstMessage !== config.first_message ||
      endCallMessage !== config.end_call_message ||
      notificaLivello !== config.notifica_admin_livello
    )
  }, [systemPrompt, model, numeroEmergenze, firstMessage, endCallMessage, notificaLivello, config])

  useUnsavedChanges(hasChanges)

  const saveMutation = useMutation({
    mutationFn: () =>
      updateVapiConfig({
        system_prompt: systemPrompt,
        model,
        numero_emergenze: numeroEmergenze || undefined,
        first_message: firstMessage,
        end_call_message: endCallMessage,
        notifica_admin_livello: notificaLivello,
      }),
    onError: () => {
      toast.error("Errore nel salvataggio della configurazione")
    },
  })

  const syncMutation = useMutation({
    mutationFn: syncVapiAssistant,
    onSuccess: (data) => {
      toast.success(data.message || 'Agente salvato con successo!')
      getMe().then(setUser).catch(() => {})
      queryClient.invalidateQueries({ queryKey: ['vapi-config'] })
    },
    onError: () => {
      toast.error("Errore nella sincronizzazione con Vapi. Verifica la connessione.")
    },
  })

  const isSaving = saveMutation.isPending || syncMutation.isPending

  const handleSaveAgent = async (e?: React.FormEvent) => {
    e?.preventDefault()
    await saveMutation.mutateAsync()
    await syncMutation.mutateAsync()
  }

  const handleReset = () => {
    if (config) {
      setSystemPrompt(config.system_prompt)
      setModel(config.model)
      setNumeroEmergenze(config.numero_emergenze || '')
      setFirstMessage(config.first_message)
      setEndCallMessage(config.end_call_message)
      setNotificaLivello(config.notifica_admin_livello)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-foreground">Assistente Vocale</h1>
        <p className="text-muted-foreground">Caricamento configurazione...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Assistente Vocale</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configura il comportamento del bot telefonico.
          </p>
        </div>
        <div className="flex gap-2">
          {hasChanges && (
            <Button variant="outline" size="sm" onClick={handleReset} disabled={isSaving}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Annulla
            </Button>
          )}
          <Button
            onClick={() => handleSaveAgent()}
            disabled={isSaving || (!hasChanges && !!config?.vapi_assistant_id)}
          >
            <Save className="h-4 w-4 mr-1" />
            {isSaving ? 'Salvataggio...' : 'Salva agente'}
          </Button>
        </div>
      </div>

      {config?.aggiornato_at && (
        <p className="text-xs text-muted-foreground">
          Ultima modifica:{' '}
          {format(new Date(config.aggiornato_at), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
        </p>
      )}

      <form onSubmit={handleSaveAgent} className="space-y-6">
        {/* Model & Messages */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="h-4 w-4" />
              Impostazioni Generali
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Numero per Notifiche SMS</Label>
              <Input
                value={numeroEmergenze}
                onChange={(e) => setNumeroEmergenze(e.target.value)}
                placeholder="Es: +393331234567"
              />
              <p className="text-xs text-muted-foreground">
                Numero a cui verranno inviati gli SMS di notifica.
                Se lasciato vuoto, verrà usato il tuo numero principale (se configurato nel Profilo).
              </p>
            </div>

            <div className="space-y-2">
              <Label>Notifiche SMS all'amministratore</Label>
              <Select
                value={notificaLivello}
                onValueChange={(v) => setNotificaLivello(v as NotificaLivello)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona quando ricevere SMS" />
                </SelectTrigger>
                <SelectContent>
                  {NOTIFICA_LIVELLI.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {NOTIFICA_LIVELLI.find((l) => l.value === notificaLivello)?.description}
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Messaggio di Benvenuto</Label>
              <Textarea
                value={firstMessage}
                onChange={(e) => setFirstMessage(e.target.value)}
                rows={3}
                placeholder="Es: Buongiorno, hai raggiunto il servizio di segnalazione condominiale..."
              />
              <p className="text-xs text-muted-foreground">
                Il primo messaggio che il bot pronuncierà quando qualcuno chiama.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Messaggio di Fine Chiamata</Label>
              <Textarea
                value={endCallMessage}
                onChange={(e) => setEndCallMessage(e.target.value)}
                rows={3}
                placeholder="Es: Grazie per la segnalazione. Arrivederci."
              />
              <p className="text-xs text-muted-foreground">
                Il messaggio che il bot pronuncierà prima di chiudere la chiamata.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* System Prompt */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="h-4 w-4" />
              System Prompt
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Istruzioni per l'Assistente</Label>
              <Textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={12}
                className="font-mono text-xs leading-relaxed resize-y min-h-[200px]"
                placeholder="Inserisci le istruzioni per l'assistente vocale..."
              />
              <p className="text-xs text-muted-foreground">
                Il system prompt definisce la personalità, il comportamento e le regole dell'assistente.
                Usa i placeholder come {'{nome_condominio}'}, {'{indirizzo}'}, {'{contatti_professionisti}'} per
                inserire variabili che verranno sostituite automaticamente.
              </p>
            </div>
          </CardContent>
        </Card>

      </form>
    </div>
  )
}
