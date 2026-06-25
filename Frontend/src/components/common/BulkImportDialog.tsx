import { useRef, useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Download, Upload, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import type { CondominioCreate, ProfessionistaCreate, BulkInvalidRow } from '@/types'

type Resource = 'condomini' | 'professionisti'

interface BulkImportDialogProps {
  open: boolean
  onClose: () => void
  resource: Resource
  onPreview: (file: File) => Promise<{ valid: CondominioCreate[] | ProfessionistaCreate[]; invalid: BulkInvalidRow[] }>
  onConfirm: (rows: CondominioCreate[] | ProfessionistaCreate[]) => Promise<unknown>
  onDownloadTemplate: () => Promise<void>
  isConfirming: boolean
}

type Phase = 'upload' | 'preview'

const RESOURCE_LABELS: Record<Resource, { singular: string; plural: string }> = {
  condomini: { singular: 'condominio', plural: 'condomini' },
  professionisti: { singular: 'professionista', plural: 'professionisti' },
}

export default function BulkImportDialog({
  open,
  onClose,
  resource,
  onPreview,
  onConfirm,
  onDownloadTemplate,
  isConfirming,
}: BulkImportDialogProps) {
  const [phase, setPhase] = useState<Phase>('upload')
  const [isUploading, setIsUploading] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [preview, setPreview] = useState<{
    valid: CondominioCreate[] | ProfessionistaCreate[]
    invalid: BulkInvalidRow[]
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const labels = RESOURCE_LABELS[resource]

  const handleClose = () => {
    setPhase('upload')
    setPreview(null)
    onClose()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setIsUploading(true)
    try {
      const result = await onPreview(file)
      setPreview(result)
      setPhase('preview')
    } finally {
      setIsUploading(false)
    }
  }

  const handleConfirm = async () => {
    if (!preview?.valid.length) return
    await onConfirm(preview.valid)
    handleClose()
  }

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await onDownloadTemplate()
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importa lista {labels.plural}</DialogTitle>
        </DialogHeader>

        {phase === 'upload' && (
          <div className="flex flex-col gap-4 py-2">
            <div className="rounded-lg border bg-muted/40 p-4 flex flex-col gap-3">
              <p className="text-sm font-medium">1. Scarica il template Excel</p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={isDownloading}
                className="w-fit"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                Scarica template.xlsx
              </Button>
              <p className="text-sm font-medium">2. Compila il file con i tuoi dati</p>
              <p className="text-xs text-muted-foreground">
                Le colonne con * sono obbligatorie. Non modificare l'ordine delle colonne.
              </p>
              <p className="text-sm font-medium">3. Carica il file compilato</p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={handleFileChange}
            />
            <label
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <span>Analisi in corso...</span>
                </>
              ) : (
                <>
                  <Upload className="h-6 w-6" />
                  <span>Clicca per caricare il file .xlsx</span>
                  <span className="text-xs">Max 5 MB</span>
                </>
              )}
            </label>
          </div>
        )}

        {phase === 'preview' && preview && (
          <div className="flex flex-col gap-3 py-2">
            <div className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{preview.valid.length}</span>{' '}
              {preview.valid.length === 1 ? labels.singular : labels.plural}{' '}
              {preview.valid.length === 1 ? 'verrà importato' : 'verranno importati'}
              {preview.invalid.length > 0 && (
                <>
                  {' '}·{' '}
                  <span className="font-medium text-destructive">{preview.invalid.length}</span>{' '}
                  {preview.invalid.length === 1 ? 'riga non valida verrà scartata' : 'righe non valide verranno scartate'}
                </>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto flex flex-col gap-1">
              {preview.valid.map((row, i) => (
                <div key={`v-${i}`} className="flex items-center gap-2 rounded-md bg-green-50 dark:bg-green-950/30 px-3 py-1.5 text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                  <span className="font-medium">{(row as CondominioCreate).nome ?? (row as ProfessionistaCreate).nome}</span>
                  {(row as CondominioCreate).indirizzo && (
                    <span className="text-muted-foreground truncate">— {(row as CondominioCreate).indirizzo}</span>
                  )}
                  {(row as ProfessionistaCreate).telefono && (
                    <span className="text-muted-foreground">— {(row as ProfessionistaCreate).telefono}</span>
                  )}
                </div>
              ))}
              {preview.invalid.map((row, i) => (
                <div key={`i-${i}`} className="flex items-start gap-2 rounded-md bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-sm">
                  <XCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
                  <div>
                    <span className="font-medium text-destructive">Riga {row.riga}</span>
                    <span className="text-muted-foreground"> — {row.errori.join(', ')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {phase === 'upload' && (
            <Button variant="outline" onClick={handleClose}>Annulla</Button>
          )}
          {phase === 'preview' && (
            <>
              <Button variant="outline" onClick={() => setPhase('upload')}>
                Carica un altro file
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={!preview?.valid.length || isConfirming}
              >
                {isConfirming ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Importazione...</>
                ) : (
                  `Importa ${preview?.valid.length ?? 0} ${(preview?.valid.length ?? 0) === 1 ? labels.singular : labels.plural}`
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
