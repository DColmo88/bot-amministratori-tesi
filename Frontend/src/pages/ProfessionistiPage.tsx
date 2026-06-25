import { useState } from 'react'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import {
  useProfessionisti,
  useCreateProfessionista,
  useUpdateProfessionista,
  useToggleAttivo,
  useDownloadProfessionistiTemplate,
  useBulkImportProfessionistiPreview,
  useBulkImportProfessionistiConfirm,
} from '@/hooks/useProfessionisti'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { useCondomini } from '@/hooks/useCondomini'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown, FileSpreadsheet } from 'lucide-react'
import BulkImportDialog from '@/components/common/BulkImportDialog'
import {
  Plus,
  Pencil,
  Wrench,
  Phone,
  MapPin,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { categoriaLabel, CATEGORIE } from '@/lib/utils'
import EmptyState from '@/components/common/EmptyState'
import type { Categoria, Professionista, ProfessionistaCreate } from '@/types'

export default function ProfessionistiPage() {
  const { data: professionisti, isLoading } = useProfessionisti()
  const { data: condominiList } = useCondomini()
  const createMutation = useCreateProfessionista()
  const updateMutation = useUpdateProfessionista()
  const toggleMutation = useToggleAttivo()

  const [categoryTab, setCategoryTab] = useState<string>('tutti')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Professionista | null>(null)
  const [form, setForm] = useState<ProfessionistaCreate>({
    nome: '',
    categoria: 'idraulico',
    telefono: '',
    zona: '',
    note: '',
  })

  const filtered =
    professionisti?.filter(
      (p) => categoryTab === 'tutti' || p.categoria === categoryTab
    ) ?? []

  const openNew = () => {
    setEditing(null)
    setForm({
      nome: '',
      categoria: 'idraulico',
      telefono: '',
      zona: '',
      note: '',
      condomini_ids: [],
    })
    setDialogOpen(true)
  }

  const openEdit = (p: Professionista) => {
    setEditing(p)
    setForm({
      nome: p.nome,
      categoria: p.categoria,
      telefono: p.telefono,
      zona: p.zona ?? '',
      note: p.note ?? '',
      condomini_ids: p.condomini_ids ?? [],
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

  const handleToggle = (p: Professionista) => {
    toggleMutation.mutate({ id: p.id, attivo: !p.attivo })
  }

  const [bulkOpen, setBulkOpen] = useState(false)
  const downloadTemplate = useDownloadProfessionistiTemplate()
  const bulkPreview = useBulkImportProfessionistiPreview()
  const bulkConfirm = useBulkImportProfessionistiConfirm()

  const isSaving = createMutation.isPending || updateMutation.isPending

  useUnsavedChanges(dialogOpen)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-2xl font-bold text-foreground">Professionisti</h1>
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
              Aggiungi un professionista
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setBulkOpen(true)}>
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Importa lista
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Category Tabs */}
      <Tabs value={categoryTab} onValueChange={setCategoryTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="tutti">Tutti</TabsTrigger>
          {CATEGORIE.map((c) => (
            <TabsTrigger key={c} value={c}>
              {categoriaLabel[c]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={<Wrench className="h-12 w-12" />}
              title={
                categoryTab === 'tutti'
                  ? 'Nessun professionista registrato'
                  : `Nessun professionista per ${categoriaLabel[categoryTab as Categoria]}`
              }
              description="Registra i professionisti di riferimento. L'assistente li contatterà automaticamente in caso di guasto."
              action={{ label: 'Aggiungi professionista', onClick: openNew }}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Telefono</TableHead>
                  <TableHead>Zona</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow
                    key={p.id}
                    className={!p.attivo ? 'opacity-60' : ''}
                  >
                    <TableCell className="font-medium">
                      <div className="flex flex-col gap-1">
                        <span>{p.nome}</span>
                        {(!p.condomini_ids || p.condomini_ids.length === 0) && (
                          <Badge
                            variant="secondary"
                            className="w-fit bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800 dark:hover:bg-orange-900/30"
                          >
                            Nessun condominio
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {categoriaLabel[p.categoria]}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {p.telefono}
                    </TableCell>
                    <TableCell>{p.zona ?? '-'}</TableCell>
                    <TableCell className="max-w-[200px] truncate" title={p.note ?? ''}>
                      {p.note ?? '-'}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => handleToggle(p)}
                        disabled={toggleMutation.isPending}
                        className="flex items-center gap-1"
                      >
                        {p.attivo ? (
                          <ToggleRight className="h-5 w-5 text-green-600" />
                        ) : (
                          <ToggleLeft className="h-5 w-5 text-gray-400" />
                        )}
                        <span className="text-xs">
                          {p.attivo ? 'Attivo' : 'Inattivo'}
                        </span>
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-2 md:hidden">
            {filtered.map((p) => (
              <Card
                key={p.id}
                className={!p.attivo ? 'opacity-60' : ''}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-semibold">{p.nome}</h3>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <Badge variant="outline">
                          {categoriaLabel[p.categoria]}
                        </Badge>
                        {(!p.condomini_ids || p.condomini_ids.length === 0) && (
                          <Badge
                            variant="secondary"
                            className="bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-50 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800 dark:hover:bg-orange-900/30"
                          >
                            Nessun condominio
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggle(p)}
                      >
                        {p.attivo ? (
                          <ToggleRight className="h-5 w-5 text-green-600" />
                        ) : (
                          <ToggleLeft className="h-5 w-5 text-gray-400" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(p)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {p.telefono}
                    </p>
                    {p.zona && (
                      <p className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {p.zona}
                      </p>
                    )}
                    {p.note && (
                      <p className="italic mt-1 line-clamp-2" title={p.note}>
                        {p.note}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <BulkImportDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        resource="professionisti"
        onPreview={(file) => bulkPreview.mutateAsync(file)}
        onConfirm={(rows) => bulkConfirm.mutateAsync(rows as ProfessionistaCreate[])}
        onDownloadTemplate={() => downloadTemplate.mutateAsync()}
        isConfirming={bulkConfirm.isPending}
      />

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Modifica Professionista' : 'Nuovo Professionista'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={form.nome}
                onChange={(e) =>
                  setForm({ ...form, nome: e.target.value })
                }
                required
                placeholder="Nome e Cognome"
              />
            </div>

            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={form.categoria}
                onValueChange={(v) =>
                  setForm({ ...form, categoria: v as Categoria })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIE.map((c) => (
                    <SelectItem key={c} value={c}>
                      {categoriaLabel[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Telefono</Label>
              <Input
                value={form.telefono}
                onChange={(e) =>
                  setForm({ ...form, telefono: e.target.value })
                }
                required
                placeholder="+39 ..."
              />
            </div>

            <div className="space-y-2">
              <Label>Zona</Label>
              <Input
                value={form.zona ?? ''}
                onChange={(e) =>
                  setForm({ ...form, zona: e.target.value })
                }
                placeholder="Es. Milano Nord"
              />
            </div>

            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea
                value={form.note ?? ''}
                onChange={(e) =>
                  setForm({ ...form, note: e.target.value })
                }
                placeholder="Note aggiuntive..."
              />
            </div>

            <div className="space-y-4 pt-2 border-t mt-4">
              <Label>Condomini Collegati</Label>
              <p className="text-xs text-muted-foreground -mt-3">Associa questo professionista a uno o più condomini specifici affinché Vapi possa indicarlo in caso di necessità.</p>
              <div className="border rounded-md max-h-48 overflow-y-auto bg-muted divide-y divide-border">
                {condominiList?.map((c) => {
                  const isChecked = (form.condomini_ids ?? []).includes(c.id)
                  const toggleCond = () => {
                    const current = form.condomini_ids ?? [];
                    const next = isChecked
                      ? current.filter((id) => id !== c.id)
                      : [...current, c.id];
                    setForm({ ...form, condomini_ids: next });
                  };
                  return (
                    <label key={c.id} className="flex flex-row items-center p-3 hover:bg-accent cursor-pointer">
                      <div className="flex-1">
                        <h4 className="text-sm font-medium">{c.nome}</h4>
                        <p className="text-xs text-muted-foreground line-clamp-1">{c.indirizzo}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={toggleCond}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                      />
                    </label>
                  )
                })}
                {!condominiList?.length && (
                  <p className="text-sm p-4 text-center text-muted-foreground">Nessun condominio disponibile nel database.</p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? 'Salvando...'
                  : editing
                  ? 'Aggiorna'
                  : 'Crea'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
