import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material'

export function LoadingState({ label = 'Loading listings…' }: { label?: string }) {
  return (
    <Stack spacing={2} sx={{ minHeight: 260, color: 'text.secondary', alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress size={32} aria-label={label} />
      <Typography>{label}</Typography>
    </Stack>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Box sx={{ py: 5 }}>
      <Alert severity="error" action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}>
        {message}
      </Alert>
    </Box>
  )
}
