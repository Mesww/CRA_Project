import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
const RequireStaff = lazy(() => import('./pages/StaffPages').then(({ RequireStaff: Page }) => ({ default: Page })))
const LoginPage = lazy(() => import('./pages/StaffPages').then(({ LoginPage: Page }) => ({ default: Page })))
const ChangePasswordPage = lazy(() => import('./pages/StaffPages').then(({ ChangePasswordPage: Page }) => ({ default: Page })))
const StaffWorkspacePage = lazy(() => import('./pages/StaffPages').then(({ StaffWorkspacePage: Page }) => ({ default: Page })))

const CondoListPage = lazy(() => import('./pages/CondoListPage').then(({ CondoListPage }) => ({ default: CondoListPage })))
const PublicCondoPage = lazy(() => import('./pages/PublicCondoPage').then(({ PublicCondoPage }) => ({ default: PublicCondoPage })))
const CondoFormPage = lazy(() => import('./pages/CondoFormPage').then(({ CondoFormPage }) => ({ default: CondoFormPage })))
const CondoDetailPage = lazy(() => import('./pages/CondoDetailPage').then(({ CondoDetailPage }) => ({ default: CondoDetailPage })))

const theme = createTheme({
  palette: {
    primary: { main: '#6B544C', contrastText: '#FFFFFF' },
    secondary: { main: '#C9A7A1' },
    text: { primary: '#3F3430', secondary: '#6B544C' },
    background: { default: '#F6F1ED', paper: '#FFFFFF' },
    divider: '#EAE6E3',
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", "IBM Plex Sans Thai", sans-serif',
    h1: { fontWeight: 500 },
    h2: { fontWeight: 500 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: { styleOverrides: { root: { border: '1px solid #EAE6E3', boxShadow: 'none' } } },
  },
})

function RouteLoadingFallback() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      Loading page…
    </div>
  )
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
       <AuthProvider>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/condos" element={<PublicCondoPage />} />
            <Route path="/condos/new" element={<RequireStaff><CondoFormPage /></RequireStaff>} />
            <Route path="/condos/:id/edit" element={<RequireStaff><CondoFormPage /></RequireStaff>} />
            <Route path="/condos/:id" element={<CondoDetailPage />} />
            <Route path="/staff/inventory" element={<RequireStaff><CondoListPage /></RequireStaff>} />
            <Route path="/staff/condos/:id" element={<RequireStaff><CondoDetailPage staffMode /></RequireStaff>} />
            <Route path="/staff/login" element={<LoginPage />} />
            <Route path="/staff/change-password" element={<RequireStaff><ChangePasswordPage /></RequireStaff>} />
            <Route path="/staff" element={<RequireStaff><StaffWorkspacePage /></RequireStaff>} />
            <Route path="*" element={<Navigate to="/condos" replace />} />
          </Routes>
        </Suspense>
       </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
