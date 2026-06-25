import { Component, type ReactNode, type ErrorInfo } from 'react'
import { Button } from '@/components/ui/button'
import { AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack)

    // Chunk load failure after a new Vercel deploy — reload once to fetch fresh assets
    if (
      error.message.includes('Failed to fetch dynamically imported module') ||
      error.message.includes('Importing a module script failed')
    ) {
      const reloaded = sessionStorage.getItem('chunk_reload')
      if (!reloaded) {
        sessionStorage.setItem('chunk_reload', '1')
        window.location.reload()
      }
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-7 w-7 text-destructive" />
          </div>
          <div className="text-center max-w-md">
            <h1 className="text-xl font-bold text-foreground mb-2">
              Qualcosa è andato storto
            </h1>
            <p className="text-sm text-muted-foreground mb-6">
              Si è verificato un errore imprevisto. Prova a ricaricare la pagina.
              Se il problema persiste, contatta il supporto.
            </p>
            {this.state.error && (
              <p className="text-xs font-mono text-muted-foreground/60 bg-muted rounded p-2 mb-4 text-left break-all">
                {this.state.error.message}
              </p>
            )}
          </div>
          <div className="flex gap-3">
            <Button onClick={this.handleReset} variant="outline">
              Riprova
            </Button>
            <Button onClick={() => window.location.href = '/'}>
              Torna alla Home
            </Button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
