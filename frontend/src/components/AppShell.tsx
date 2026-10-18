import type { ReactNode } from 'react'
import { Box, Button, Container, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'

/** Shared shell for operational pages and the staff sign-in flow. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#F6F1ED' }}>
      <Box component="header" sx={{ bgcolor: '#fff', borderBottom: '1px solid #EAE6E3' }}>
        <Container maxWidth="xl" sx={{ py: 1.5 }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Box component={RouterLink} to="/staff/inventory" sx={{ textDecoration: 'none', color: '#3F3430', display: 'inline-flex', alignItems: 'baseline', gap: 1.5 }}>
              <Typography sx={{ fontSize: 23, fontWeight: 700, letterSpacing: '0.17em', lineHeight: 1 }}>UNORA</Typography>
              <Typography variant="caption" sx={{ color: '#6B544C', letterSpacing: '0.1em' }}>STAFF</Typography>
            </Box>
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
              <Button component={RouterLink} to="/staff/inventory" size="small">Inventory</Button>
              <Button component={RouterLink} to="/staff" size="small">Staff tools</Button>
              <Button component={RouterLink} to="/condos" size="small">Public site</Button>
            </Stack>
          </Stack>
        </Container>
      </Box>
      <Box component="main">{children}</Box>
    </Box>
  )
}
