import { useState } from 'react'
import { Pencil, X, Save, StickyNote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useNoteInterne } from '@/hooks/useConversazioni'

interface InternalNotesProps {
  convId: string
  initialNotes: string | null
}

export default function InternalNotes({ convId, initialNotes }: InternalNotesProps) {
  const [notes, setNotes] = useState(initialNotes ?? '')
  const [draft, setDraft] = useState(initialNotes ?? '')
  const [editing, setEditing] = useState(false)
  const mutation = useNoteInterne(convId)

  const startEdit = () => {
    setDraft(notes)
    setEditing(true)
  }

  const cancel = () => {
    setDraft(notes)
    setEditing(false)
  }

  const save = () => {
    mutation.mutate(draft || null, {
      onSuccess: () => {
        setNotes(draft)
        setEditing(false)
      },
    })
  }

  return (
    <div>
      {editing ? (
        <div className="space-y-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Aggiungi note interne per questa segnalazione..."
            rows={4}
            className="text-sm resize-none"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Escape') cancel()
            }}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={mutation.isPending}>
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {mutation.isPending ? 'Salvando...' : 'Salva'}
            </Button>
            <Button size="sm" variant="ghost" onClick={cancel} disabled={mutation.isPending}>
              <X className="mr-1.5 h-3.5 w-3.5" />
              Annulla
            </Button>
          </div>
        </div>
      ) : (
        <div className="group relative min-h-[60px]">
          {notes ? (
            <>
              <p className="text-sm text-foreground/80 whitespace-pre-wrap pr-8">{notes}</p>
              <button
                onClick={startEdit}
                className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
                title="Modifica note"
                aria-label="Modifica note interne"
              >
                <Pencil className="h-3.5 w-3.5 text-gray-400" />
              </button>
            </>
          ) : (
            <button
              onClick={startEdit}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <StickyNote className="h-4 w-4" />
              Aggiungi una nota interna...
            </button>
          )}
        </div>
      )}
    </div>
  )
}
