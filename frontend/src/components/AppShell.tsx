import type { ReactNode } from 'react'
import { Box, Container, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box component="header" sx={{ bgcolor: '#0b3b3b', color: 'white' }}>
        <Container maxWidth="xl" sx={{ py: { xs: 2, sm: 2.5 } }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Typography aria-hidden="true" sx={{ color: '#f59e0b', fontSize: 30, lineHeight: 1 }}>▥</Typography>
            <Box component={RouterLink} to="/condos" sx={{ textDecoration: 'none', color: 'inherit' }}>
              <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Condo Atlas</Typography>
              <Typography variant="caption" sx={{ color: '#b9d8d4' }}>Inventory workspace</Typography>
            </Box>
          </Stack>
        </Container>
      </Box>
      <Box component="main">{children}</Box>
    </Box>
  )
}
