import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { register } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Building2, AlertCircle, ShieldX } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/lib/utils'

export default function RegisterPage() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [telefono, setTelefono] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inviteToken = searchParams.get('invite')

  // Se non c'è il parametro invite nella URL, mostra un messaggio di accesso negato
  if (!inviteToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--sidebar))] px-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-600/20 via-transparent to-transparent" />
        <Card className="relative w-full max-w-md border-0 shadow-2xl">
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10">
              <ShieldX className="h-6 w-6 text-destructive" />
            </div>
            <h2 className="text-xl font-bold text-foreground">Registrazione su invito</h2>
            <p className="text-sm text-muted-foreground">
              La registrazione è disponibile solo tramite link di invito.
              Contatta l'amministratore del sistema per riceverne uno.
            </p>
            <Button
              variant="outline"
              onClick={() => navigate('/login')}
              className="mt-2"
            >
              Torna al login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await register({
        nome,
        email,
        password,
        telefono: telefono || undefined,
        invite_token: inviteToken,
      })
      toast.success('Registrazione completata con successo! Ora puoi accedere.')
      navigate('/login')
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Errore durante la registrazione. Riprova.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--sidebar))] px-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-600/20 via-transparent to-transparent" />
      <Card className="relative w-full max-w-md border-0 shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/25">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <CardTitle className="text-xl font-bold text-foreground">
            Crea Account
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Registrati per gestire i tuoi condomini
          </p>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="nome">Nome o Ragione Sociale</Label>
              <Input
                id="nome"
                type="text"
                placeholder="Studio Rossi"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@esempio.it"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="telefono">Telefono (opzionale)</Label>
              <Input
                id="telefono"
                type="tel"
                placeholder="+39 333 1234567"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                minLength={8}
              />
              <p className="text-xs text-muted-foreground">
                Minimo 8 caratteri, almeno una lettera e un numero
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Registrazione in corso...' : 'Registrati'}
            </Button>
            
            <div className="text-center text-sm">
              <span className="text-muted-foreground">Hai già un account? </span>
              <Button 
                variant="link" 
                className="p-0 h-auto" 
                onClick={(e) => {
                  e.preventDefault()
                  navigate('/login')
                }}
              >
                Accedi
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
