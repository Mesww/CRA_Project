import { Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Button, Fade } from '@mui/material'

export interface DestructiveConfirmationDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function DestructiveConfirmationDialog({
  open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', loading = false, onConfirm, onCancel,
}: DestructiveConfirmationDialogProps) {
  return (
    <Dialog open={open} onClose={loading ? undefined : onCancel} slots={{ transition: Fade }} aria-labelledby="confirmation-dialog-title">
      <DialogTitle id="confirmation-dialog-title">{title}</DialogTitle>
      <DialogContent><DialogContentText>{message}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
        <Button onClick={onConfirm} color="error" variant="contained" disabled={loading}>{loading ? 'Working…' : confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  )
}
