import { useState, useRef } from 'react'
import {
  useCondomini,
  useCreateCondominio,
  useUpdateCondominio,
  useDeleteCondominio,
  useExtractFromDocument,
  useDownloadCondominiTemplate,
  useBulkImportCondominiPreview,
  useBulkImportCondominiConfirm,
} from '@/hooks/useCondomini'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useProfessionisti } from '@/hooks/useProfessionisti'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import EmptyState from '@/components/common/EmptyState'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown, FileSpreadsheet } from 'lucide-react'
import BulkImportDialog from '@/components/common/BulkImportDialog'
import {
  Building2,
  Plus,
  Pencil,
  MapPin,
  Trash2,
  Upload,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Condominio, CondominioCreate } from '@/types'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'

export default function CondominiPage() {
  const { data: condomini, isLoading } = useCondomini()
  const { data: professionistiList } = useProfessionisti()
  const createMutation = useCreateCondominio()
  const updateMutation = useUpdateCondominio()
  const deleteMutation = useDeleteCondominio()
  const extractMutation = useExtractFromDocument()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Condominio | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Condominio | null>(null)
  const [form, setForm] = useState<CondominioCreate>({
    nome: '',
    indirizzo: '',
    note: '',
    dotazioni_presenti: '',
    contatti_professionisti: '',
    regolamento_sintetico: '',
    prossima_assemblea: '',
    info_aggiuntive: '',
  })

  const openNew = () => {
    setEditing(null)
    setSelectedFileName(null)
    setForm({
      nome: '', indirizzo: '', note: '',
      dotazioni_presenti: '', contatti_professionisti: '',
      regolamento_sintetico: '', prossima_assemblea: '', info_aggiuntive: '',
      professionisti_ids: [],
    })
    setDialogOpen(true)
  }

  const openEdit = (c: Condominio) => {
    setEditing(c)
    setSelectedFileName(null)
    setForm({
      nome: c.nome, indirizzo: c.indirizzo, note: c.note ?? '',
      dotazioni_presenti: c.dotazioni_presenti ?? '',
      contatti_professionisti: c.contatti_professionisti ?? '',
      regolamento_sintetico: c.regolamento_sintetico ?? '',
      prossima_assemblea: c.prossima_assemblea ?? '',
      info_aggiuntive: c.info_aggiuntive ?? '',
      professionisti_ids: c.professionisti_ids ?? [],
    })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (editing) {
      await updateMutation.mutateAsync({ id: editing.id, data: form })
    } else {
      await createMutation.mutateAsync(form)
    }
    setDialogOpen(false)
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return
    await deleteMutation.mutateAsync(deleteConfirm.id)
    setDeleteConfirm(null)
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validazione client-side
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

    setSelectedFileName(file.name)

    const result = await extractMutation.mutateAsync(file)

    // Merge dei campi estratti nel form
    setForm((prev) => ({
      ...prev,
      ...(result.nome && { nome: result.nome }),
      ...(result.indirizzo && { indirizzo: result.indirizzo }),
      ...(result.dotazioni_presenti && { dotazioni_presenti: result.dotazioni_presenti }),
      ...(result.contatti_professionisti && { contatti_professionisti: result.contatti_professionisti }),
      ...(result.regolamento_sintetico && { regolamento_sintetico: result.regolamento_sintetico }),
      ...(result.prossima_assemblea && { prossima_assemblea: result.prossima_assemblea }),
      ...(result.info_aggiuntive && { info_aggiuntive: result.info_aggiuntive }),
    }))
    toast.success('Campi compilati dal documento. Verifica i dati prima di salvare.')

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const [bulkOpen, setBulkOpen] = useState(false)
  const downloadTemplate = useDownloadCondominiTemplate()
  const bulkPreview = useBulkImportCondominiPreview()
  const bulkConfirm = useBulkImportCondominiConfirm()

  const isSaving = createMutation.isPending || updateMutation.isPending

  // L'utente ha modifiche non salvate se il dialog è aperto
  useUnsavedChanges(dialogOpen)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Condomini</h1>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi
              <ChevronDown className="h-4 w-4 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={openNew}>
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi un condominio
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setBulkOpen(true)}>
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Importa lista
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !condomini || condomini.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={<Building2 className="h-12 w-12" />}
              title="Nessun condominio configurato"
              description="Aggiungi i tuoi condomini per iniziare a gestire le segnalazioni. L'assistente vocale li utilizzerà per classificare le chiamate."
              action={{ label: 'Aggiungi il primo condominio', onClick: openNew }}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {condomini.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 dark:bg-primary/15">
                      <Building2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {c.nome}
                      </h3>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <Badge
                          variant="outline"
                          className="bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800"
                        >
                          Attivo
                        </Badge>
                        {(() => {
                          const hasProfessionisti = !!c.contatti_professionisti || c.professionisti_ids.length > 0
                          const hasDotazioni = !!c.dotazioni_presenti
                          const hasRegolamento = !!c.regolamento_sintetico
                          const isComplete = hasProfessionisti && hasDotazioni && hasRegolamento

                          if (isComplete) {
                            return (
                              <Badge variant="secondary" className="bg-green-50 text-green-700 border border-green-200 hover:bg-green-50 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800 dark:hover:bg-green-900/30">
                                Informazioni complete
                              </Badge>
                            )
                          }
                          return (
                            <>
                              {!hasProfessionisti && (
                                <Badge variant="secondary" className="bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800 dark:hover:bg-orange-900/30">
                                  Professionisti mancanti
                                </Badge>
                              )}
                              {!hasDotazioni && (
                                <Badge variant="secondary" className="bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800 dark:hover:bg-orange-900/30">
                                  Dotazioni mancanti
                                </Badge>
                              )}
                              {!hasRegolamento && (
                                <Badge variant="secondary" className="bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800 dark:hover:bg-orange-900/30">
                                  Regolamento mancante
                                </Badge>
                              )}
                            </>
                          )
                        })()}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(c)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex items-start gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  {c.indirizzo}
                </div>

                {c.note && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {c.note}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-xs text-muted-foreground">
                    Creato{' '}
                    {format(new Date(c.creato_at), 'dd/MM/yyyy', {
                      locale: it,
                    })}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => setDeleteConfirm(c)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" />
                    Disattiva
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog for Create/Edit */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Modifica Condominio' : 'Nuovo Condominio'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            {/* Upload documento per compilazione automatica */}
            <div className="mb-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx"
                onChange={handleFileSelect}
                className="hidden"
              />
              {extractMutation.isPending ? (
                <div className="flex items-center justify-center gap-3 rounded-lg border-2 border-dashed border-primary/30 bg-primary/5 p-4">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <div className="text-sm">
                    <p className="font-medium text-foreground">Analisi del documento in corso...</p>
                    {selectedFileName && (
                      <p className="text-muted-foreground">{selectedFileName}</p>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 p-4 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
                >
                  <Upload className="h-4 w-4" />
                  Carica un documento (PDF, DOCX) per compilare automaticamente i campi
                </button>
              )}
            </div>

            <Tabs defaultValue="base" className="mt-2">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="base" className="text-xs sm:text-sm">
                  Info Base
                  {(!form.nome || !form.indirizzo) && (
                    <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-orange-400 inline-block" />
                  )}
                </TabsTrigger>
                <TabsTrigger value="vapi" className="text-xs sm:text-sm">Info Aggiuntive</TabsTrigger>
                <TabsTrigger value="professionisti" className="text-xs sm:text-sm">Professionisti</TabsTrigger>
              </TabsList>

              <TabsContent value="base" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Nome *</Label>
                  <Input
                    value={form.nome}
                    onChange={(e) => setForm({ ...form, nome: e.target.value })}
                    required
                    placeholder="Es. Condominio Rossi"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Indirizzo *</Label>
                  <Input
                    value={form.indirizzo}
                    onChange={(e) => setForm({ ...form, indirizzo: e.target.value })}
                    required
                    placeholder="Es. Via Roma 1, Milano"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Note Interne</Label>
                  <Textarea
                    value={form.note ?? ''}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    placeholder="Note aggiuntive (non visibili a Vapi)..."
                  />
                </div>
              </TabsContent>

              <TabsContent value="vapi" className="space-y-4 mt-4">
                <p className="text-xs text-muted-foreground">
                  Informazioni aggiuntive sul condominio: regolamento, dotazioni, contatti e altri dettagli utili per la gestione.
                </p>
                <div className="space-y-2">
                  <Label>Regolamento Sintetico</Label>
                  <Textarea
                    rows={3}
                    value={form.regolamento_sintetico ?? ''}
                    onChange={(e) => setForm({ ...form, regolamento_sintetico: e.target.value })}
                    placeholder="Regole principali (es. orari silenzio, raccolta differenziata)"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Dotazioni Presenti</Label>
                  <Textarea
                    rows={3}
                    value={form.dotazioni_presenti ?? ''}
                    onChange={(e) => setForm({ ...form, dotazioni_presenti: e.target.value })}
                    placeholder="Es. Ascensore panoramico, giardino, caldaia centralizzata"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contatti Professionisti (testo libero)</Label>
                  <Textarea
                    rows={3}
                    value={form.contatti_professionisti ?? ''}
                    onChange={(e) => setForm({ ...form, contatti_professionisti: e.target.value })}
                    placeholder="Lista testuale artigiani per l'assistente vocale"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Prossima Assemblea</Label>
                  <Textarea
                    rows={3}
                    value={form.prossima_assemblea ?? ''}
                    onChange={(e) => setForm({ ...form, prossima_assemblea: e.target.value })}
                    placeholder="Es. 15 Aprile alle ore 20:30 presso l'atrio"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Info Aggiuntive</Label>
                  <Textarea
                    rows={3}
                    value={form.info_aggiuntive ?? ''}
                    onChange={(e) => setForm({ ...form, info_aggiuntive: e.target.value })}
                    placeholder="Altre note utili esclusivamente per l'intelligenza artificiale"
                  />
                </div>
              </TabsContent>

              <TabsContent value="professionisti" className="mt-4">
                <p className="text-xs text-muted-foreground mb-3">
                  Spunta i professionisti di riferimento per questo stabile. L'assistente li consiglierà ai condomini in caso di guasti.
                </p>
                <div className="border rounded-md max-h-64 overflow-y-auto bg-muted divide-y divide-border">
                  {professionistiList?.map((p) => {
                    const isChecked = (form.professionisti_ids ?? []).includes(p.id)
                    const toggleProf = () => {
                      const current = form.professionisti_ids ?? []
                      const next = isChecked
                        ? current.filter((id) => id !== p.id)
                        : [...current, p.id]
                      setForm({ ...form, professionisti_ids: next })
                    }
                    return (
                      <label key={p.id} className="flex flex-row items-center p-3 hover:bg-accent cursor-pointer">
                        <div className="flex-1">
                          <h4 className="text-sm font-medium">{p.nome}</h4>
                          <p className="text-xs text-muted-foreground capitalize">{p.categoria}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={toggleProf}
                          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                        />
                      </label>
                    )
                  })}
                  {!professionistiList?.length && (
                    <p className="text-sm p-4 text-center text-muted-foreground">
                      Nessun professionista disponibile nel database.
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Salvando...' : editing ? 'Aggiorna' : 'Crea'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <BulkImportDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        resource="condomini"
        onPreview={(file) => bulkPreview.mutateAsync(file)}
        onConfirm={(rows) => bulkConfirm.mutateAsync(rows as CondominioCreate[])}
        onDownloadTemplate={() => downloadTemplate.mutateAsync()}
        isConfirming={bulkConfirm.isPending}
      />

      {/* Confirm Delete Dialog */}
      <Dialog
        open={!!deleteConfirm}
        onOpenChange={(open) => !open && setDeleteConfirm(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disattiva Condominio</DialogTitle>
            <DialogDescription>
              Sei sicuro di voler disattivare{' '}
              <span className="font-semibold">{deleteConfirm?.nome}</span>?
              Il condominio non sarà più visibile nella lista ma i dati
              saranno conservati.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteConfirm(null)}
            >
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Disattivando...' : 'Disattiva'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
