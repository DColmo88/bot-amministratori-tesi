import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { resetPassword } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Building2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { extractErrorMessage } from '@/lib/utils'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const navigate = useNavigate()

  const [nuovaPassword, setNuovaPassword] = useState('')
  const [confermaPassword, setConfermaPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--sidebar))] px-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-600/20 via-transparent to-transparent" />
        <Card className="relative w-full max-w-sm border-0 shadow-2xl">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <p className="text-sm text-muted-foreground">Link non valido o mancante.</p>
              <Button variant="outline" onClick={() => navigate('/login')}>Torna al login</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (nuovaPassword !== confermaPassword) {
      setError('Le password non coincidono.')
      return
    }

    setLoading(true)
    try {
      await resetPassword(token, nuovaPassword)
      setDone(true)
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Token non valido o scaduto. Richiedi un nuovo link.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--sidebar))] px-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-600/20 via-transparent to-transparent" />

      <Card className="relative w-full max-w-sm border-0 shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/25">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <CardTitle className="text-xl font-bold text-foreground">
            {done ? 'Password aggiornata' : 'Nuova password'}
          </CardTitle>
          <p className="text-[13px] text-muted-foreground">
            {done ? 'Puoi accedere con la nuova password' : 'Scegli una nuova password sicura'}
          </p>
        </CardHeader>

        <CardContent>
          {done ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-5 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm text-emerald-800 dark:text-emerald-300">
                  Password aggiornata con successo.
                </p>
              </div>
              <Button className="w-full h-10" onClick={() => navigate('/login')}>
                Vai al login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[13px]">Nuova password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Almeno 8 caratteri, lettere e numeri"
                  value={nuovaPassword}
                  onChange={(e) => setNuovaPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="h-10"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="conferma" className="text-[13px]">Conferma password</Label>
                <Input
                  id="conferma"
                  type="password"
                  placeholder="Ripeti la password"
                  value={confermaPassword}
                  onChange={(e) => setConfermaPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="h-10"
                />
              </div>

              <Button type="submit" className="w-full h-10" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Aggiornamento...
                  </>
                ) : (
                  'Aggiorna password'
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
