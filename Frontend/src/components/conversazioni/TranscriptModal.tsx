import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface TranscriptModalProps {
  open: boolean
  onClose: () => void
  title: string
  content: string
}

export default function TranscriptModal({
  open,
  onClose,
  title,
  content,
}: TranscriptModalProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto max-h-[60vh] whitespace-pre-wrap text-sm text-gray-700 leading-relaxed">
          {content}
        </div>
      </DialogContent>
    </Dialog>
  )
}
