import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { useAuthStore } from '@/stores/authStore'
import { useEffect, useState, lazy, Suspense } from 'react'
import { getMe } from '@/api/me'

// Layout (non lazy — sempre necessario)
import AppLayout from '@/components/layout/AppLayout'
import ErrorBoundary from '@/components/common/ErrorBoundary'

// Pages — lazy loaded
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'))
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const SegnalazioniPage = lazy(() => import('@/pages/SegnalazioniPage'))
const SegnalazioneDetailPage = lazy(() => import('@/pages/SegnalazioneDetailPage'))
const CalendarioPage = lazy(() => import('@/pages/CalendarioPage'))
const CondominiPage = lazy(() => import('@/pages/CondominiPage'))
const ProfessionistiPage = lazy(() => import('@/pages/ProfessionistiPage'))
const ProfiloPage = lazy(() => import('@/pages/ProfiloPage'))
const AssistantPage = lazy(() => import('@/pages/AssistantPage'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function ProtectedRoute() {
  const token = useAuthStore((s) => s.token)
  if (!token) return <Navigate to="/login" replace />
  return <Outlet />
}

function PublicRoute() {
  const token = useAuthStore((s) => s.token)
  if (token) return <Navigate to="/" replace />
  return <Outlet />
}

/**
 * Wraps the dashboard routes: if the user has NOT completed onboarding,
 * redirect them to /onboarding instead of showing the dashboard.
 */
function OnboardingGuard() {
  const { user, setUser, token } = useAuthStore()
  const [checking, setChecking] = useState(!user)

  useEffect(() => {
    if (token && !user) {
      getMe()
        .then(setUser)
        .finally(() => setChecking(false))
    }
  }, [token, user, setUser])

  if (checking) return null

  if (user && !user.onboarding_completato) {
    return <Navigate to="/onboarding" replace />
  }

  return <Outlet />
}

const SuspenseFallback = (
  <div className="flex h-screen items-center justify-center bg-background">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
)

function SuspenseWrapper({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={SuspenseFallback}>{children}</Suspense>
}

const router = createBrowserRouter([
  {
    element: <SuspenseWrapper><PublicRoute /></SuspenseWrapper>,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <SuspenseWrapper><ProtectedRoute /></SuspenseWrapper>,
    children: [
      { path: '/onboarding', element: <OnboardingPage /> },
      {
        element: <OnboardingGuard />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', element: <DashboardPage /> },
              { path: '/segnalazioni', element: <SegnalazioniPage /> },
              { path: '/segnalazioni/:id', element: <SegnalazioneDetailPage /> },
              { path: '/calendario', element: <CalendarioPage /> },
              { path: '/condomini', element: <CondominiPage /> },
              { path: '/professionisti', element: <ProfessionistiPage /> },
              { path: '/profilo', element: <ProfiloPage /> },
              { path: '/assistente', element: <AssistantPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
