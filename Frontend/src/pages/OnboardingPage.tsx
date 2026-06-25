import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/authStore'
import { updateMe, completeOnboarding } from '@/api/me'
import { updateVapiConfig, syncVapiAssistant } from '@/api/vapi'
import { createCondominio } from '@/api/condomini'
import { createProfessionista } from '@/api/professionisti'
import { useExtractFromDocument } from '@/hooks/useCondomini'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  User,
  Bot,
  Building2,
  Wrench,
  Rocket,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  PartyPopper,
  Phone,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
  Loader2,
  CheckCircle2,
  XCircle,
  Download,
  FileSpreadsheet,
} from 'lucide-react'
import { bulkImportCondominiPreview, downloadCondominiTemplate } from '@/api/condomini'
import { bulkImportProfessionistiPreview, downloadProfessionistiTemplate } from '@/api/professionisti'
import type { Categoria, CondominioCreate, BulkInvalidRow, ProfessionistaCreate } from '@/types'

// ─── Types ─────────────────────────────────────────────
type BulkMode = 'manuale' | 'excel'

interface StudioData {
  nome_studio: string
  telefono: string
  numero_emergenze: string
}

interface AssistenteData {
  first_message: string
  end_call_message: string
}

interface CondominioData {
  nome: string
  indirizzo: string
  note: string
  dotazioni_presenti?: string
  contatti_professionisti?: string
  regolamento_sintetico?: string
  prossima_assemblea?: string
  info_aggiuntive?: string
}

interface ProfessionistaData {
  nome: string
  categoria: Categoria
  telefono: string
  zona?: string
  note?: string
}

// ─── Constants ─────────────────────────────────────────
const STEPS = [
  { icon: User, label: 'Profilo Studio' },
  { icon: Bot, label: 'Assistente' },
  { icon: Building2, label: 'Condominio' },
  { icon: Wrench, label: 'Professionista' },
  { icon: Rocket, label: 'Attivazione' },
]

const DEFAULT_FIRST_MESSAGE =
  'Buongiorno, ha raggiunto il servizio di segnalazione condominiale. Come posso aiutarla?'
const DEFAULT_END_CALL_MESSAGE =
  'Grazie per la chiamata. L\'amministratore la contatterà al più presto se necessario. Arrivederci.'

const CATEGORIE: { value: Categoria; label: string }[] = [
  { value: 'idraulico', label: 'Idraulico' },
  { value: 'elettrico', label: 'Elettricista' },
  { value: 'ascensore', label: 'Ascensorista' },
  { value: 'struttura', label: 'Struttura / Edile' },
  { value: 'riscaldamento', label: 'Riscaldamento' },
  { value: 'altro', label: 'Altro' },
]

// ─── Main component ────────────────────────────────────
export default function OnboardingPage() {
  const navigate = useNavigate()
  const { user, setUser } = useAuthStore()
  const [currentStep, setCurrentStep] = useState(0)
  const [isActivating, setIsActivating] = useState(false)
  const [activationDone, setActivationDone] = useState(false)

  // Step data
  const [studio, setStudio] = useState<StudioData>({
    nome_studio: user?.nome ?? '',
    telefono: user?.telefono ?? '',
    numero_emergenze: '',
  })
  const [assistente, setAssistente] = useState<AssistenteData>({
    first_message: DEFAULT_FIRST_MESSAGE,
    end_call_message: DEFAULT_END_CALL_MESSAGE,
  })
  const [condomini, setCondomini] = useState<CondominioData[]>([
    { nome: '', indirizzo: '', note: '' },
  ])
  const [professionisti, setProfessionisti] = useState<ProfessionistaData[]>([
    { nome: '', categoria: 'idraulico', telefono: '' },
  ])
  const [skipProfessionista, setSkipProfessionista] = useState(false)
  const extractMutation = useExtractFromDocument()
  const [extractingForIdx, setExtractingForIdx] = useState<number | null>(null)

  // Condomini Excel states
  const [condominiMode, setCondominiMode] = useState<BulkMode>('manuale')
  const [condominiExcelPreview, setCondominiExcelPreview] = useState<{
    valid: CondominioCreate[]
    invalid: BulkInvalidRow[]
  } | null>(null)
  const [isCondominiPreviewing, setIsCondominiPreviewing] = useState(false)
  const [isCondominiDownloading, setIsCondominiDownloading] = useState(false)

  // Professionisti Excel states
  const [professionistiMode, setProfessionistiMode] = useState<BulkMode>('manuale')
  const [professionistiExcelPreview, setProfessionistiExcelPreview] = useState<{
    valid: ProfessionistaCreate[]
    invalid: BulkInvalidRow[]
  } | null>(null)
  const [isProfessionistiPreviewing, setIsProfessionistiPreviewing] = useState(false)
  const [isProfessionistiDownloading, setIsProfessionistiDownloading] = useState(false)

  // Redirect if already onboarded
  useEffect(() => {
    if (user?.onboarding_completato) {
      navigate('/', { replace: true })
    }
  }, [user, navigate])

  // ─── Validation ─────────────
  const isStep1Valid = studio.nome_studio.trim().length >= 2 && studio.telefono.trim().length >= 5
  const isStep2Valid = assistente.first_message.trim().length >= 10 && assistente.end_call_message.trim().length >= 10
  const isStep3Valid = condominiMode === 'excel'
    ? (condominiExcelPreview?.valid.length ?? 0) > 0
    : condomini.every((c) => c.nome.trim().length >= 2 && c.indirizzo.trim().length >= 3)

  const isStep4Valid = skipProfessionista || (
    professionistiMode === 'excel'
      ? (professionistiExcelPreview?.valid.length ?? 0) > 0
      : professionisti.every(p => p.nome.trim().length >= 2 && p.telefono.trim().length >= 5)
  )

  const canProceed = [isStep1Valid, isStep2Valid, isStep3Valid, isStep4Valid, true][currentStep]

  // ─── Navigation ─────────────
  const goNext = () => { if (canProceed && currentStep < 4) setCurrentStep(currentStep + 1) }
  const goBack = () => { if (currentStep > 0) setCurrentStep(currentStep - 1) }

  // ─── Condomini array helpers ─────────────
  const addCondominio = () => {
    setCondomini([...condomini, { nome: '', indirizzo: '', note: '' }])
  }
  const removeCondominio = (idx: number) => {
    if (condomini.length > 1) setCondomini(condomini.filter((_, i) => i !== idx))
  }
  const updateCondominio = (idx: number, field: keyof CondominioData, value: string) => {
    const updated = [...condomini]
    updated[idx] = { ...updated[idx], [field]: value }
    setCondomini(updated)
  }

  // ─── Professionisti array helpers ─────────────
  const addProfessionista = () => {
    setProfessionisti([...professionisti, { nome: '', categoria: 'idraulico', telefono: '' }])
  }
  const removeProfessionista = (idx: number) => {
    if (professionisti.length > 1) setProfessionisti(professionisti.filter((_, i) => i !== idx))
  }
  const updateProfessionista = (idx: number, field: keyof ProfessionistaData, value: string) => {
    const updated = [...professionisti]
    updated[idx] = { ...updated[idx], [field]: value }
    setProfessionisti(updated)
  }

  const handleExtractFile = async (idx: number, file: File) => {
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!validTypes.includes(file.type)) {
      toast.error('Formato non supportato. Caricare un file PDF o DOCX.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File troppo grande. Dimensione massima: 10 MB.')
      return
    }

    setExtractingForIdx(idx)
    try {
      const result = await extractMutation.mutateAsync(file)
      setCondomini((prev) => {
        const updated = [...prev]
        updated[idx] = {
          ...updated[idx],
          ...(result.nome && { nome: result.nome }),
          ...(result.indirizzo && { indirizzo: result.indirizzo }),
          ...(result.dotazioni_presenti && { dotazioni_presenti: result.dotazioni_presenti }),
          ...(result.contatti_professionisti && { contatti_professionisti: result.contatti_professionisti }),
          ...(result.regolamento_sintetico && { regolamento_sintetico: result.regolamento_sintetico }),
          ...(result.prossima_assemblea && { prossima_assemblea: result.prossima_assemblea }),
          ...(result.info_aggiuntive && { info_aggiuntive: result.info_aggiuntive }),
        }
        return updated
      })
      toast.success('Campi compilati dal documento. Verifica i dati prima di continuare.')
    } catch {
      // errore già gestito dalla mutation
    } finally {
      setExtractingForIdx(null)
    }
  }

  // ─── Condomini Excel handlers ─────────────
  const handleCondominiExcelPreview = async (file: File) => {
    setIsCondominiPreviewing(true)
    try {
      const result = await bulkImportCondominiPreview(file)
      setCondominiExcelPreview(result)
    } catch {
      toast.error("Errore nell'analisi del file Excel")
    } finally {
      setIsCondominiPreviewing(false)
    }
  }

  const handleCondominiExcelConfirm = () => {
    if (!condominiExcelPreview?.valid.length) return
    setCondomini(condominiExcelPreview.valid.map(r => ({
      nome: r.nome,
      indirizzo: r.indirizzo,
      note: r.note ?? '',
      dotazioni_presenti: r.dotazioni_presenti ?? '',
      regolamento_sintetico: r.regolamento_sintetico ?? '',
      prossima_assemblea: r.prossima_assemblea ?? '',
    })))
    setCondominiMode('manuale')
    setCondominiExcelPreview(null)
    toast.success(`${condominiExcelPreview.valid.length} condomini caricati`)
  }

  const handleCondominiDownloadTemplate = async () => {
    setIsCondominiDownloading(true)
    try {
      await downloadCondominiTemplate()
    } catch {
      toast.error('Errore nel download del template')
    } finally {
      setIsCondominiDownloading(false)
    }
  }

  // ─── Professionisti Excel handlers ─────────────
  const handleProfessionistiExcelPreview = async (file: File) => {
    setIsProfessionistiPreviewing(true)
    try {
      const result = await bulkImportProfessionistiPreview(file)
      setProfessionistiExcelPreview(result)
    } catch {
      toast.error("Errore nell'analisi del file Excel")
    } finally {
      setIsProfessionistiPreviewing(false)
    }
  }

  const handleProfessionistiExcelConfirm = () => {
    if (!professionistiExcelPreview?.valid.length) return
    setProfessionisti(professionistiExcelPreview.valid.map(r => ({
      nome: r.nome,
      categoria: r.categoria as Categoria,
      telefono: r.telefono,
      zona: r.zona ?? '',
      note: r.note ?? '',
    })))
    setProfessionistiMode('manuale')
    setProfessionistiExcelPreview(null)
    toast.success(`${professionistiExcelPreview.valid.length} professionisti caricati`)
  }

  const handleProfessionistiDownloadTemplate = async () => {
    setIsProfessionistiDownloading(true)
    try {
      await downloadProfessionistiTemplate()
    } catch {
      toast.error('Errore nel download del template')
    } finally {
      setIsProfessionistiDownloading(false)
    }
  }

  // ─── Activation (Step 5) ─────────────
  const handleActivate = async () => {
    setIsActivating(true)
    try {
      // 1. Save studio profile
      const updatedUser = await updateMe({
        telefono: studio.telefono,
        nome_studio: studio.nome_studio,
      })
      setUser(updatedUser)

      // 2. Save Vapi config (first_message, end_call_message, numero_emergenze)
      await updateVapiConfig({
        first_message: assistente.first_message,
        end_call_message: assistente.end_call_message,
        numero_emergenze: studio.numero_emergenze || undefined,
      })

      // 3. Create condomini
      for (const cond of condomini) {
        await createCondominio({
          nome: cond.nome,
          indirizzo: cond.indirizzo,
          note: cond.note || undefined,
          dotazioni_presenti: cond.dotazioni_presenti || undefined,
          contatti_professionisti: cond.contatti_professionisti || undefined,
          regolamento_sintetico: cond.regolamento_sintetico || undefined,
          prossima_assemblea: cond.prossima_assemblea || undefined,
          info_aggiuntive: cond.info_aggiuntive || undefined,
        })
      }

      // 4. Create professionisti (if not skipped)
      if (!skipProfessionista) {
        for (const prof of professionisti) {
          if (prof.nome.trim()) {
            await createProfessionista({
              nome: prof.nome,
              categoria: prof.categoria,
              telefono: prof.telefono,
              zona: prof.zona || undefined,
              note: prof.note || undefined,
            })
          }
        }
      }

      // 5. Sync with Vapi
      await syncVapiAssistant()

      // 6. Mark onboarding complete
      const finalUser = await completeOnboarding()
      setUser(finalUser)

      setActivationDone(true)
    } catch (err: unknown) {
      console.error('Onboarding activation error:', err)
      const message =
        err instanceof Error ? err.message : 'Errore durante l\'attivazione. Riprova.'
      const axiosDetail =
        typeof err === 'object' && err !== null && 'response' in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : undefined
      toast.error(axiosDetail || message)
    } finally {
      setIsActivating(false)
    }
  }

  // ─── Render ─────────────
  if (activationDone) {
    return <SuccessScreen onGoToDashboard={() => navigate('/', { replace: true })} />
  }

  return (
    <div className="onboarding-page">
      {/* Progress bar */}
      <div className="onboarding-header">
        <div className="onboarding-stepper">
          {STEPS.map((step, i) => {
            const Icon = step.icon
            const isActive = i === currentStep
            const isDone = i < currentStep
            return (
              <div key={i} className={`onboarding-step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
                <div className="step-indicator">
                  {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span className="step-label">{step.label}</span>
                {i < STEPS.length - 1 && <ChevronRight className="step-chevron" />}
              </div>
            )
          })}
        </div>
        <p className="onboarding-progress-text">
          Passaggio {currentStep + 1} di {STEPS.length}
        </p>
      </div>

      {/* Step content */}
      <div className="onboarding-content">
        {currentStep === 0 && (
          <Step1Studio data={studio} onChange={setStudio} />
        )}
        {currentStep === 1 && (
          <Step2Assistente data={assistente} onChange={setAssistente} />
        )}
        {currentStep === 2 && (
          <Step3Condomini
            data={condomini}
            onUpdate={updateCondominio}
            onAdd={addCondominio}
            onRemove={removeCondominio}
            extractingForIdx={extractingForIdx}
            onExtractFile={handleExtractFile}
            mode={condominiMode}
            onModeChange={setCondominiMode}
            excelPreview={condominiExcelPreview}
            onExcelFileSelected={handleCondominiExcelPreview}
            onExcelConfirm={handleCondominiExcelConfirm}
            onDownloadTemplate={handleCondominiDownloadTemplate}
            isPreviewing={isCondominiPreviewing}
            isDownloading={isCondominiDownloading}
          />
        )}
        {currentStep === 3 && (
          <Step4Professionista
            data={professionisti}
            onAdd={addProfessionista}
            onRemove={removeProfessionista}
            onUpdate={updateProfessionista}
            skip={skipProfessionista}
            onToggleSkip={() => setSkipProfessionista(!skipProfessionista)}
            mode={professionistiMode}
            onModeChange={setProfessionistiMode}
            excelPreview={professionistiExcelPreview}
            onExcelFileSelected={handleProfessionistiExcelPreview}
            onExcelConfirm={handleProfessionistiExcelConfirm}
            onDownloadTemplate={handleProfessionistiDownloadTemplate}
            isPreviewing={isProfessionistiPreviewing}
            isDownloading={isProfessionistiDownloading}
          />
        )}
        {currentStep === 4 && (
          <Step5Riepilogo
            studio={studio}
            assistente={assistente}
            condomini={condomini}
            professionisti={skipProfessionista ? [] : professionisti.filter(p => p.nome.trim())}
            isActivating={isActivating}
            onActivate={handleActivate}
          />
        )}
      </div>

      {/* Navigation buttons */}
      {currentStep < 4 && (
        <div className="onboarding-footer">
          <Button
            variant="outline"
            onClick={goBack}
            disabled={currentStep === 0}
            className="onboarding-btn-back"
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Indietro
          </Button>
          <Button
            onClick={goNext}
            disabled={!canProceed}
            className="onboarding-btn-next"
          >
            Avanti
            <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </div>
      )}
    </div>
  )
}

// ─── Step 1: Profilo Studio ────────────────────────────
function Step1Studio({
  data,
  onChange,
}: {
  data: StudioData
  onChange: (d: StudioData) => void
}) {
  return (
    <div className="onboarding-step-container">
      <div className="step-header">
        <div className="step-icon-big">
          <User className="h-7 w-7" />
        </div>
        <h2>Il tuo Studio</h2>
        <p className="step-description">
          Raccontaci qualcosa del tuo studio di amministrazione. Queste informazioni saranno utilizzate per personalizzare l'assistente vocale.
        </p>
      </div>

      <div className="step-fields">
        <div className="field-group">
          <Label htmlFor="nome_studio">Nome dello Studio *</Label>
          <Input
            id="nome_studio"
            value={data.nome_studio}
            onChange={(e) => onChange({ ...data, nome_studio: e.target.value })}
            placeholder="Es: Studio Rossi Amministrazioni"
          />
          <p className="field-hint">
            Il nome comparirà nel messaggio di presentazione dell'assistente vocale.
          </p>
        </div>

        <div className="field-group">
          <Label htmlFor="telefono">Telefono principale *</Label>
          <Input
            id="telefono"
            type="tel"
            value={data.telefono}
            onChange={(e) => onChange({ ...data, telefono: e.target.value })}
            placeholder="Es: +393331234567"
          />
          <p className="field-hint">
            Il numero su cui riceverai le notifiche SMS in caso di emergenze.
          </p>
        </div>

        <div className="field-group">
          <Label htmlFor="numero_emergenze">Numero per Emergenze (opzionale)</Label>
          <Input
            id="numero_emergenze"
            type="tel"
            value={data.numero_emergenze}
            onChange={(e) => onChange({ ...data, numero_emergenze: e.target.value })}
            placeholder="Es: +393339876543"
          />
          <p className="field-hint">
            Se diverso dal numero principale. In caso di emergenza, l'SMS verrà inviato a questo numero.
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Step 2: Personalizza Assistente ───────────────────
function Step2Assistente({
  data,
  onChange,
}: {
  data: AssistenteData
  onChange: (d: AssistenteData) => void
}) {
  return (
    <div className="onboarding-step-container">
      <div className="step-header">
        <div className="step-icon-big">
          <Bot className="h-7 w-7" />
        </div>
        <h2>Personalizza l'Assistente</h2>
        <p className="step-description">
          Configura i messaggi che l'assistente pronuncerà all'inizio e alla fine di ogni chiamata.
          Puoi usare i nostri suggerimenti o scriverne di tuoi.
        </p>
      </div>

      <div className="step-fields">
        <div className="field-group">
          <Label htmlFor="first_message">Messaggio di Benvenuto *</Label>
          <Textarea
            id="first_message"
            value={data.first_message}
            onChange={(e) => onChange({ ...data, first_message: e.target.value })}
            rows={3}
            placeholder="Il messaggio che il bot pronuncerà quando risponde..."
          />
          {data.first_message !== DEFAULT_FIRST_MESSAGE && (
            <button
              type="button"
              className="suggestion-chip"
              onClick={() => onChange({ ...data, first_message: DEFAULT_FIRST_MESSAGE })}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Usa il nostro suggerimento
            </button>
          )}
          <p className="field-hint">
            Questa è la prima frase che il chiamante sentirà quando l'assistente risponde al telefono.
          </p>
        </div>

        <div className="field-group">
          <Label htmlFor="end_call_message">Messaggio di Fine Chiamata *</Label>
          <Textarea
            id="end_call_message"
            value={data.end_call_message}
            onChange={(e) => onChange({ ...data, end_call_message: e.target.value })}
            rows={3}
            placeholder="Il messaggio che il bot pronuncerà prima di chiudere..."
          />
          {data.end_call_message !== DEFAULT_END_CALL_MESSAGE && (
            <button
              type="button"
              className="suggestion-chip"
              onClick={() => onChange({ ...data, end_call_message: DEFAULT_END_CALL_MESSAGE })}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Usa il nostro suggerimento
            </button>
          )}
          <p className="field-hint">
            Questa frase viene pronunciata prima di chiudere la chiamata, dopo aver raccolto la segnalazione.
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Step 3: Condomini ─────────────────────────────────
function Step3Condomini({
  data, onUpdate, onAdd, onRemove, extractingForIdx, onExtractFile,
  mode, onModeChange, excelPreview, onExcelFileSelected, onExcelConfirm,
  onDownloadTemplate, isPreviewing, isDownloading,
}: {
  data: CondominioData[]
  onUpdate: (idx: number, field: keyof CondominioData, value: string) => void
  onAdd: () => void
  onRemove: (idx: number) => void
  extractingForIdx: number | null
  onExtractFile: (idx: number, file: File) => void
  mode: 'manuale' | 'excel'
  onModeChange: (m: 'manuale' | 'excel') => void
  excelPreview: { valid: CondominioCreate[]; invalid: BulkInvalidRow[] } | null
  onExcelFileSelected: (file: File) => void
  onExcelConfirm: () => void
  onDownloadTemplate: () => void
  isPreviewing: boolean
  isDownloading: boolean
}) {
  const excelFileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="onboarding-step-container">
      <div className="step-header">
        <div className="step-icon-big">
          <Building2 className="h-7 w-7" />
        </div>
        <h2>Aggiungi i tuoi Condomini</h2>
        <p className="step-description">
          Configura i tuoi condomini per rendere l'assistente funzionante.
          Puoi aggiungerli uno alla volta o importarli da un file Excel.
        </p>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => onModeChange('manuale')}
          className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${mode === 'manuale' ? 'border-primary bg-primary/10 text-primary' : 'border-muted text-muted-foreground hover:border-primary/40'}`}
        >
          <Plus className="h-4 w-4" />
          Aggiungi manualmente
        </button>
        <button
          type="button"
          onClick={() => onModeChange('excel')}
          className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${mode === 'excel' ? 'border-primary bg-primary/10 text-primary' : 'border-muted text-muted-foreground hover:border-primary/40'}`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Importa da Excel
        </button>
      </div>

      {mode === 'manuale' && (
        <div className="step-fields">
          {data.map((cond, idx) => (
            <div key={idx} className="condominio-card">
              {data.length > 1 && (
                <div className="condominio-card-header">
                  <span className="condominio-card-title">Condominio {idx + 1}</span>
                  <button type="button" className="condominio-remove-btn" onClick={() => onRemove(idx)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
              <div className="condominio-fields">
                <div className="field-group">
                  <input
                    type="file" accept=".pdf,.docx"
                    id={`doc-upload-${idx}`} className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) { onExtractFile(idx, f); e.target.value = '' } }}
                  />
                  {extractingForIdx === idx ? (
                    <div className="flex items-center gap-2 rounded-lg border-2 border-dashed border-primary/30 bg-primary/5 p-3 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                      <span className="text-muted-foreground">Analisi documento in corso...</span>
                    </div>
                  ) : (
                    <label htmlFor={`doc-upload-${idx}`} className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 p-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground">
                      <Upload className="h-4 w-4 shrink-0" />
                      Carica regolamento (PDF, DOCX) per compilare automaticamente
                    </label>
                  )}
                </div>
                <div className="field-group">
                  <Label>Nome condominio *</Label>
                  <Input value={cond.nome} onChange={(e) => onUpdate(idx, 'nome', e.target.value)} placeholder="Es: Residenza dei Pini" />
                </div>
                <div className="field-row">
                  <div className="field-group flex-1">
                    <Label>Indirizzo *</Label>
                    <Input value={cond.indirizzo} onChange={(e) => onUpdate(idx, 'indirizzo', e.target.value)} placeholder="Es: Via Roma 10, Milano" />
                  </div>
                </div>
                <div className="field-group">
                  <Label>Note / Regolamento (opzionale)</Label>
                  <Textarea value={cond.note} onChange={(e) => onUpdate(idx, 'note', e.target.value)} rows={2} placeholder="Informazioni aggiuntive, regolamento, dotazioni..." />
                </div>
              </div>
            </div>
          ))}
          <button type="button" className="add-condominio-btn" onClick={onAdd}>
            <Plus className="h-4 w-4" />
            Aggiungi un altro condominio
          </button>
        </div>
      )}

      {mode === 'excel' && (
        <div className="step-fields">
          {!excelPreview ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border bg-muted/40 p-4 flex flex-col gap-3">
                <p className="text-sm font-medium">1. Scarica il template Excel</p>
                <Button variant="outline" size="sm" onClick={onDownloadTemplate} disabled={isDownloading} className="w-fit">
                  {isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                  Scarica template.xlsx
                </Button>
                <p className="text-sm font-medium">2. Compila il file con i tuoi condomini</p>
                <p className="text-xs text-muted-foreground">Le colonne Nome e Indirizzo sono obbligatorie. Non modificare l'ordine delle colonne.</p>
                <p className="text-sm font-medium">3. Carica il file compilato</p>
              </div>
              <input ref={excelFileInputRef} type="file" accept=".xlsx" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) { onExcelFileSelected(f); e.target.value = '' } }}
              />
              <label
                onClick={() => excelFileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground ${isPreviewing ? 'pointer-events-none opacity-60' : ''}`}
              >
                {isPreviewing ? (
                  <><Loader2 className="h-6 w-6 animate-spin text-primary" /><span>Analisi in corso...</span></>
                ) : (
                  <><Upload className="h-6 w-6" /><span>Clicca per caricare il file .xlsx</span><span className="text-xs">Max 5 MB</span></>
                )}
              </label>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{excelPreview.valid.length}</span> {excelPreview.valid.length === 1 ? 'condominio verrà importato' : 'condomini verranno importati'}
                {excelPreview.invalid.length > 0 && (
                  <> · <span className="font-medium text-destructive">{excelPreview.invalid.length}</span> {excelPreview.invalid.length === 1 ? 'riga scartata' : 'righe scartate'}</>
                )}
              </div>
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
                {excelPreview.valid.map((row, i) => (
                  <div key={`v-${i}`} className="flex items-center gap-2 rounded-md bg-green-50 dark:bg-green-950/30 px-3 py-1.5 text-sm">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                    <span className="font-medium">{row.nome}</span>
                    <span className="text-muted-foreground truncate">— {row.indirizzo}</span>
                  </div>
                ))}
                {excelPreview.invalid.map((row, i) => (
                  <div key={`i-${i}`} className="flex items-start gap-2 rounded-md bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-sm">
                    <XCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
                    <div><span className="font-medium text-destructive">Riga {row.riga}</span><span className="text-muted-foreground"> — {row.errori.join(', ')}</span></div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => excelFileInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-2" />Carica un altro file
                </Button>
                <Button size="sm" onClick={onExcelConfirm} disabled={!excelPreview.valid.length}>
                  Usa questi {excelPreview.valid.length} condomini
                </Button>
              </div>
              <input ref={excelFileInputRef} type="file" accept=".xlsx" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) { onExcelFileSelected(f); e.target.value = '' } }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Step 4: Professionista ────────────────────────────
function Step4Professionista({
  data, onAdd, onRemove, onUpdate, skip, onToggleSkip,
  mode, onModeChange, excelPreview, onExcelFileSelected, onExcelConfirm,
  onDownloadTemplate, isPreviewing, isDownloading,
}: {
  data: ProfessionistaData[]
  onAdd: () => void
  onRemove: (idx: number) => void
  onUpdate: (idx: number, field: keyof ProfessionistaData, value: string) => void
  skip: boolean
  onToggleSkip: () => void
  mode: 'manuale' | 'excel'
  onModeChange: (m: 'manuale' | 'excel') => void
  excelPreview: { valid: ProfessionistaCreate[]; invalid: BulkInvalidRow[] } | null
  onExcelFileSelected: (file: File) => void
  onExcelConfirm: () => void
  onDownloadTemplate: () => void
  isPreviewing: boolean
  isDownloading: boolean
}) {
  const excelFileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="onboarding-step-container">
      <div className="step-header">
        <div className="step-icon-big">
          <Wrench className="h-7 w-7" />
        </div>
        <h2>Aggiungi i tuoi Professionisti</h2>
        <p className="step-description">
          Inserisci i tecnici di riferimento. Questo passaggio è opzionale: potrai aggiungere professionisti in qualsiasi momento.
        </p>
      </div>

      <div className="step-fields">
        <button type="button" className={`skip-toggle ${skip ? 'active' : ''}`} onClick={onToggleSkip}>
          <div className={`skip-toggle-check ${skip ? 'checked' : ''}`}>
            {skip && <Check className="h-3.5 w-3.5" />}
          </div>
          Salta per ora — aggiungerò i professionisti più tardi
        </button>

        {!skip && (
          <>
            <div className="flex gap-2 mb-2">
              <button type="button"
                onClick={() => onModeChange('manuale')}
                className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${mode === 'manuale' ? 'border-primary bg-primary/10 text-primary' : 'border-muted text-muted-foreground hover:border-primary/40'}`}
              >
                <Plus className="h-4 w-4" />Aggiungi manualmente
              </button>
              <button type="button"
                onClick={() => onModeChange('excel')}
                className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${mode === 'excel' ? 'border-primary bg-primary/10 text-primary' : 'border-muted text-muted-foreground hover:border-primary/40'}`}
              >
                <FileSpreadsheet className="h-4 w-4" />Importa da Excel
              </button>
            </div>

            {mode === 'manuale' && (
              <>
                {data.map((prof, idx) => (
                  <div key={idx} className="condominio-card">
                    {data.length > 1 && (
                      <div className="condominio-card-header">
                        <span className="condominio-card-title">Professionista {idx + 1}</span>
                        <button type="button" className="condominio-remove-btn" onClick={() => onRemove(idx)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <div className="prof-fields">
                      <div className="field-group">
                        <Label>Nome *</Label>
                        <Input value={prof.nome} onChange={(e) => onUpdate(idx, 'nome', e.target.value)} placeholder="Es: Mario Idraulici Srl" />
                      </div>
                      <div className="field-row">
                        <div className="field-group flex-1">
                          <Label>Specializzazione *</Label>
                          <Select value={prof.categoria} onValueChange={(v) => onUpdate(idx, 'categoria', v)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {CATEGORIE.map((c) => (
                                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="field-group flex-1">
                          <Label>Telefono *</Label>
                          <Input type="tel" value={prof.telefono} onChange={(e) => onUpdate(idx, 'telefono', e.target.value)} placeholder="Es: +393331234567" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" className="add-condominio-btn" onClick={onAdd}>
                  <Plus className="h-4 w-4" />
                  Aggiungi un altro professionista
                </button>
              </>
            )}

            {mode === 'excel' && (
              <div className="flex flex-col gap-4">
                {!excelPreview ? (
                  <>
                    <div className="rounded-lg border bg-muted/40 p-4 flex flex-col gap-3">
                      <p className="text-sm font-medium">1. Scarica il template Excel</p>
                      <Button variant="outline" size="sm" onClick={onDownloadTemplate} disabled={isDownloading} className="w-fit">
                        {isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                        Scarica template.xlsx
                      </Button>
                      <p className="text-sm font-medium">2. Compila il file con i tuoi professionisti</p>
                      <p className="text-xs text-muted-foreground">Nome, categoria e telefono sono obbligatori. Valori categoria: idraulico, elettrico, ascensore, struttura, riscaldamento, amministrativo, altro.</p>
                      <p className="text-sm font-medium">3. Carica il file compilato</p>
                    </div>
                    <input ref={excelFileInputRef} type="file" accept=".xlsx" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) { onExcelFileSelected(f); e.target.value = '' } }}
                    />
                    <label
                      onClick={() => excelFileInputRef.current?.click()}
                      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground ${isPreviewing ? 'pointer-events-none opacity-60' : ''}`}
                    >
                      {isPreviewing ? (
                        <><Loader2 className="h-6 w-6 animate-spin text-primary" /><span>Analisi in corso...</span></>
                      ) : (
                        <><Upload className="h-6 w-6" /><span>Clicca per caricare il file .xlsx</span><span className="text-xs">Max 5 MB</span></>
                      )}
                    </label>
                  </>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{excelPreview.valid.length}</span> {excelPreview.valid.length === 1 ? 'professionista verrà importato' : 'professionisti verranno importati'}
                      {excelPreview.invalid.length > 0 && (
                        <> · <span className="font-medium text-destructive">{excelPreview.invalid.length}</span> {excelPreview.invalid.length === 1 ? 'riga scartata' : 'righe scartate'}</>
                      )}
                    </div>
                    <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
                      {excelPreview.valid.map((row, i) => (
                        <div key={`v-${i}`} className="flex items-center gap-2 rounded-md bg-green-50 dark:bg-green-950/30 px-3 py-1.5 text-sm">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                          <span className="font-medium">{row.nome}</span>
                          <span className="text-muted-foreground">— {row.categoria} — {row.telefono}</span>
                        </div>
                      ))}
                      {excelPreview.invalid.map((row, i) => (
                        <div key={`i-${i}`} className="flex items-start gap-2 rounded-md bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-sm">
                          <XCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
                          <div><span className="font-medium text-destructive">Riga {row.riga}</span><span className="text-muted-foreground"> — {row.errori.join(', ')}</span></div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button variant="outline" size="sm" onClick={() => excelFileInputRef.current?.click()}>
                        <Upload className="h-4 w-4 mr-2" />Carica un altro file
                      </Button>
                      <Button size="sm" onClick={onExcelConfirm} disabled={!excelPreview.valid.length}>
                        Usa questi {excelPreview.valid.length} professionisti
                      </Button>
                    </div>
                    <input ref={excelFileInputRef} type="file" accept=".xlsx" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) { onExcelFileSelected(f); e.target.value = '' } }}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Step 5: Riepilogo e Attivazione ───────────────────
function Step5Riepilogo({
  studio,
  assistente,
  condomini,
  professionisti,
  isActivating,
  onActivate,
}: {
  studio: StudioData
  assistente: AssistenteData
  condomini: CondominioData[]
  professionisti: ProfessionistaData[]
  isActivating: boolean
  onActivate: () => void
}) {
  return (
    <div className="onboarding-step-container">
      <div className="step-header">
        <div className="step-icon-big">
          <Rocket className="h-7 w-7" />
        </div>
        <h2>Tutto pronto!</h2>
        <p className="step-description">
          Controlla il riepilogo e attiva il tuo assistente vocale. La configurazione del numero
          di telefono verrà successivamente gestita dall'amministratore del sistema.
        </p>
      </div>

      <div className="riepilogo-list">
        <div className="riepilogo-item">
          <div className="riepilogo-icon done"><Check className="h-4 w-4" /></div>
          <div>
            <p className="riepilogo-title">Studio configurato</p>
            <p className="riepilogo-detail">{studio.nome_studio}</p>
            <p className="riepilogo-detail"><Phone className="h-3 w-3 inline mr-1" />{studio.telefono}</p>
          </div>
        </div>

        <div className="riepilogo-item">
          <div className="riepilogo-icon done"><Check className="h-4 w-4" /></div>
          <div>
            <p className="riepilogo-title">Assistente personalizzato</p>
            <p className="riepilogo-detail truncate-text">Benvenuto: "{assistente.first_message.slice(0, 60)}…"</p>
          </div>
        </div>

        <div className="riepilogo-item">
          <div className="riepilogo-icon done"><Check className="h-4 w-4" /></div>
          <div>
            <p className="riepilogo-title">
              {condomini.length} {condomini.length === 1 ? 'condominio inserito' : 'condomini inseriti'}
            </p>
            {condomini.map((c, i) => (
              <p key={i} className="riepilogo-detail">{c.nome} — {c.indirizzo}</p>
            ))}
          </div>
        </div>

        <div className="riepilogo-item">
          <div className={`riepilogo-icon ${professionisti.length > 0 ? 'done' : 'skipped'}`}>
            {professionisti.length > 0 ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          </div>
          <div>
            <p className="riepilogo-title">
              {professionisti.length > 0
                ? `${professionisti.length} ${professionisti.length === 1 ? 'professionista inserito' : 'professionisti inseriti'}`
                : 'Nessun professionista (puoi aggiungerlo dopo)'}
            </p>
            {professionisti.map((p, i) => (
              <p key={i} className="riepilogo-detail">{p.nome} — {p.telefono}</p>
            ))}
          </div>
        </div>
      </div>

      <div className="onboarding-footer" style={{ justifyContent: 'center', paddingTop: '1.5rem' }}>
        <Button
          size="lg"
          onClick={onActivate}
          disabled={isActivating}
          className="activate-btn"
        >
          {isActivating ? (
            <>
              <div className="spinner" />
              Attivazione in corso...
            </>
          ) : (
            <>
              <Rocket className="h-5 w-5 mr-2" />
              Attiva il mio assistente
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

// ─── Success Screen ────────────────────────────────────
function SuccessScreen({ onGoToDashboard }: { onGoToDashboard: () => void }) {
  return (
    <div className="onboarding-page">
      <div className="success-screen">
        <div className="success-icon">
          <PartyPopper className="h-16 w-16" />
        </div>
        <h1>Il tuo assistente è pronto!</h1>
        <p>
          L'assistente vocale è stato configurato e sincronizzato con successo.
          La configurazione del numero di telefono verrà completata dall'amministratore del sistema.
        </p>
        <Button size="lg" onClick={onGoToDashboard} className="mt-6">
          Vai alla Dashboard
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  )
}
