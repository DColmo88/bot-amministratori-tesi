import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getMe, updateMe, changePassword } from '@/api/me'
import { useAuthStore } from '@/stores/authStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import { User, Lock } from 'lucide-react'

export default function ProfiloPage() {
  const { data: me, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  })
  const queryClient = useQueryClient()
  const { setUser } = useAuthStore()

  // Profile form — initialized from server data, re-synced via key prop on the form
  const [nome, setNome] = useState(() => me?.nome ?? '')
  const [telefono, setTelefono] = useState(() => me?.telefono ?? '')

  // Password form
  const [passwordAttuale, setPasswordAttuale] = useState('')
  const [nuovaPassword, setNuovaPassword] = useState('')
  const [confermaPassword, setConfermaPassword] = useState('')

  // Re-sync form when server data changes (without useEffect + setState)
  const [lastMeId, setLastMeId] = useState<string | undefined>(undefined)
  if (me && me.id !== lastMeId) {
    setLastMeId(me.id)
    setNome(me.nome)
    setTelefono(me.telefono ?? '')
  }

  const profileMutation = useMutation({
    mutationFn: () => updateMe({ nome, telefono: telefono || undefined }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      setUser(updated)
      toast.success('Profilo aggiornato con successo')
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento del profilo')
    },
  })

  const passwordMutation = useMutation({
    mutationFn: () =>
      changePassword({
        password_attuale: passwordAttuale,
        nuova_password: nuovaPassword,
      }),
    onSuccess: () => {
      toast.success('Password aggiornata con successo')
      setPasswordAttuale('')
      setNuovaPassword('')
      setConfermaPassword('')
    },
    onError: () => {
      toast.error('Errore nel cambio password. Verifica la password attuale.')
    },
  })

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    profileMutation.mutate()
  }

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (nuovaPassword !== confermaPassword) {
      toast.error('Le password non corrispondono')
      return
    }
    if (nuovaPassword.length < 6) {
      toast.error('La password deve essere di almeno 6 caratteri')
      return
    }
    passwordMutation.mutate()
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-foreground">Profilo</h1>
        <p className="text-muted-foreground">Caricamento...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-foreground">Profilo</h1>

      {/* Profile Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" />
            Informazioni Personali
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={me?.email ?? ''} disabled className="bg-muted" />
              <p className="text-xs text-muted-foreground">
                L'email non può essere modificata
              </p>
            </div>

            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Telefono</Label>
              <Input
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+39 ..."
              />
            </div>

            <Button
              type="submit"
              disabled={profileMutation.isPending}
            >
              {profileMutation.isPending ? 'Salvando...' : 'Salva Modifiche'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Password Change */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" />
            Cambio Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Password Attuale</Label>
              <Input
                type="password"
                value={passwordAttuale}
                onChange={(e) => setPasswordAttuale(e.target.value)}
                required
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Nuova Password</Label>
              <Input
                type="password"
                value={nuovaPassword}
                onChange={(e) => setNuovaPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <div className="space-y-2">
              <Label>Conferma Nuova Password</Label>
              <Input
                type="password"
                value={confermaPassword}
                onChange={(e) => setConfermaPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <Button
              type="submit"
              disabled={passwordMutation.isPending}
            >
              {passwordMutation.isPending
                ? 'Aggiornando...'
                : 'Aggiorna Password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
