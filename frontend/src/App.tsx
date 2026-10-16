import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import './App.css'

const CondoListPage = lazy(() => import('./pages/CondoListPage').then(({ CondoListPage }) => ({ default: CondoListPage })))
const CondoFormPage = lazy(() => import('./pages/CondoFormPage').then(({ CondoFormPage }) => ({ default: CondoFormPage })))
const CondoDetailPage = lazy(() => import('./pages/CondoDetailPage').then(({ CondoDetailPage }) => ({ default: CondoDetailPage })))

const theme = createTheme({
  palette: {
    primary: { main: '#116466' },
    secondary: { main: '#d97706' },
    background: { default: '#f5f7f8', paper: '#ffffff' },
  },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: { styleOverrides: { root: { border: '1px solid #e5e7eb' } } },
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
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/condos" element={<CondoListPage />} />
            <Route path="/condos/new" element={<CondoFormPage />} />
            <Route path="/condos/:id/edit" element={<CondoFormPage />} />
            <Route path="/condos/:id" element={<CondoDetailPage />} />
            <Route path="*" element={<Navigate to="/condos" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
