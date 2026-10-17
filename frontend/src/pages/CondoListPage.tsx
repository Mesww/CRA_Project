import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, Grid, InputLabel, MenuItem, Select, Snackbar,
  Stack, TextField, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { fetchCondos, fetchTemplates, generatePost, updateCondo, isAbortError } from '../api/client'
import type { CondoListQuery, CondoListing, CondoSortBy, CondoSortOrder, PostTemplate } from '../api/types'
import { ApiError } from '../api/types'
import { AppShell } from '../components/AppShell'
import { ErrorState, LoadingState } from '../components/NoticeState'
import { createLatestRequestGuard } from '../utils/latestRequestGuard'
import { logger } from '../utils/logger'
import { useAuth } from '../auth/AuthContext'

type FilterKey = 'search' | 'minPrice' | 'maxPrice' | 'minBedrooms' | 'maxBedrooms' | 'minBathrooms' | 'maxBathrooms' | 'minSize' | 'maxSize'
type FilterDraft = Record<FilterKey, string>
type SortChoice = 'newest' | 'price-asc' | 'price-desc' | 'size-asc' | 'size-desc'

const blankFilters: FilterDraft = {
  search: '', minPrice: '', maxPrice: '', minBedrooms: '', maxBedrooms: '',
  minBathrooms: '', maxBathrooms: '', minSize: '', maxSize: '',
}

function numberOrUndefined(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function buildQuery(filters: FilterDraft, sort: SortChoice, page: number, pageSize: number): CondoListQuery {
  const sortParts = sort === 'newest' ? ['id', 'desc'] as const : sort.split('-') as [CondoSortBy, CondoSortOrder]
  return {
    search: filters.search,
    minPrice: numberOrUndefined(filters.minPrice), maxPrice: numberOrUndefined(filters.maxPrice),
    minBedrooms: numberOrUndefined(filters.minBedrooms), maxBedrooms: numberOrUndefined(filters.maxBedrooms),
    minBathrooms: numberOrUndefined(filters.minBathrooms), maxBathrooms: numberOrUndefined(filters.maxBathrooms),
    minSize: numberOrUndefined(filters.minSize), maxSize: numberOrUndefined(filters.maxSize),
    sortBy: sortParts[0], sortOrder: sortParts[1], limit: pageSize, offset: page * pageSize,
  }
}

function formatPrice(value: number) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(value)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export function CondoListPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [filters, setFilters] = useState<FilterDraft>(blankFilters)
  const [appliedFilters, setAppliedFilters] = useState<FilterDraft>(blankFilters)
  const [sort, setSort] = useState<SortChoice>('newest')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [rows, setRows] = useState<CondoListing[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [templateLoadingIds, setTemplateLoadingIds] = useState<Set<string>>(new Set())
  const templateLoadingIdsRef = useRef<Set<string>>(new Set())
  const latestTemplateRequestRef = useRef(createLatestRequestGuard())
  const [marketingTemplateContent, setMarketingTemplateContent] = useState<string | null>(null)
  const [marketingTemplateDraft, setMarketingTemplateDraft] = useState('')
  const [postTemplates, setPostTemplates] = useState<PostTemplate[]>([])
  const [postListingId, setPostListingId] = useState<string | null>(null)
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const query = useMemo(() => buildQuery(appliedFilters, sort, page, pageSize), [appliedFilters, page, pageSize, sort])
  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetchCondos(query, signal, Boolean(user && !user.mustChangePassword))
      logger.debug('Fetched condo listings:', response.data.length)
      setRows(response.data)
      setTotal(response.total)
      if (response.offset !== query.offset || response.limit !== query.limit) setError('The service returned inconsistent pagination data.')
    } catch (caught) {
      if (isAbortError(caught)) return
      setError(caught instanceof ApiError ? caught.message : 'Unable to load condo listings.')
      setRows([])
      setTotal(0)
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [query, user])

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => load(controller.signal))
    return () => controller.abort()
  }, [load, reloadKey])

  const openMarketingTemplate = useCallback(async (listing: CondoListing) => {
    if (templateLoadingIdsRef.current.has(listing.id)) return
    const requestId = latestTemplateRequestRef.current.start()
    setActionError(null)
    templateLoadingIdsRef.current.add(listing.id)
    setTemplateLoadingIds((current) => new Set(current).add(listing.id))
    try {
      const templates = await fetchTemplates()
      const template = templates.find((item) => item.key === 'standard-listing') ?? templates[0]
      if (!template) throw new ApiError('Create a post template before generating a post.')
      const response = await generatePost(listing.id, template.id)
      if (!latestTemplateRequestRef.current.isLatest(requestId)) return
      setPostTemplates(templates)
      setPostListingId(listing.id)
      setSelectedTemplateId(template.id)
      setMarketingTemplateContent(response.text)
      setMarketingTemplateDraft(response.text)
    } catch (caught) {
      if (!isAbortError(caught) && latestTemplateRequestRef.current.isLatest(requestId)) {
        setActionError(caught instanceof ApiError ? caught.message : 'Unable to generate a marketing template.')
      }
    } finally {
      templateLoadingIdsRef.current.delete(listing.id)
      setTemplateLoadingIds((current) => {
        const next = new Set(current)
        next.delete(listing.id)
        return next
      })
    }
  }, [])

  const selectPostTemplate = useCallback(async (templateId: string) => {
    if (!postListingId) return
    const requestId = latestTemplateRequestRef.current.start()
    setActionError(null)
    setTemplateLoadingIds((current) => new Set(current).add(postListingId))
    try {
      const response = await generatePost(postListingId, templateId)
      if (!latestTemplateRequestRef.current.isLatest(requestId)) return
      setSelectedTemplateId(templateId)
      setMarketingTemplateContent(response.text)
      setMarketingTemplateDraft(response.text)
    } catch (caught) {
      if (latestTemplateRequestRef.current.isLatest(requestId)) setActionError(caught instanceof ApiError ? caught.message : 'Unable to generate the post.')
    } finally {
      setTemplateLoadingIds((current) => { const next = new Set(current); next.delete(postListingId); return next })
    }
  }, [postListingId])

  const closeMarketingTemplate = useCallback(() => {
    latestTemplateRequestRef.current.start()
    setMarketingTemplateContent(null)
    setMarketingTemplateDraft('')
    setPostListingId(null)
    setPostTemplates([])
    setSelectedTemplateId('')
  }, [])

  const copyMarketingTemplate = useCallback(async () => {
    setActionError(null)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
      await navigator.clipboard.writeText(marketingTemplateDraft)
      setNotice('Marketing template copied to the clipboard.')
    } catch {
      setActionError('Unable to copy the marketing template to the clipboard.')
    }
  }, [marketingTemplateDraft])

  const columns = useMemo<GridColDef<CondoListing>[]>(() => [
    { field: 'id', headerName: 'ID', minWidth: 90, flex: 0.6 },
    { field: 'propertyCode', headerName: 'Property', minWidth: 120, flex: 0.8 },
    { field: 'condoName', headerName: 'Condo name', minWidth: 190, flex: 1.4 },
    { field: 'price', headerName: 'Price', minWidth: 130, flex: 0.9, valueFormatter: (value) => formatPrice(value as number) },
    { field: 'bedrooms', headerName: 'Beds', minWidth: 80, flex: 0.5 },
    { field: 'bathrooms', headerName: 'Baths', minWidth: 80, flex: 0.5 },
    { field: 'size', headerName: 'Size (m²)', minWidth: 100, flex: 0.7 },
    { field: 'ownerName', headerName: 'Owner', minWidth: 150, flex: 1 },
    ...(user ? [{ field: 'status', headerName: 'Status', minWidth: 110, flex: 0.7 }] as GridColDef<CondoListing>[] : []),
    { field: 'createdAt', headerName: 'Added', minWidth: 130, flex: 0.9, valueFormatter: (value) => formatDate(value as string) },
    {
      field: 'actions',
      headerName: 'Actions',
      minWidth: 250,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      align: 'center',
      headerAlign: 'center',
      renderCell: (params) => (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{ width: '100%', height: '100%', alignContent: 'center', alignItems: 'center' }}
          onClick={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
        >
          {user ? <Button
            size="small"
            onClick={() => { void openMarketingTemplate(params.row) }}
            disabled={templateLoadingIds.has(params.row.id)}
          >
            {templateLoadingIds.has(params.row.id) ? <CircularProgress size={16} aria-label="Loading post" /> : 'Post'}
          </Button> : null}
          {user ? <Button
            size="small"
            onClick={() => navigate(`/condos/${encodeURIComponent(params.row.id)}/edit`)}
            disabled={false}
          >
            Edit
          </Button> : null}
          {user && <Button size="small" onClick={() => { void updateCondo(params.row.id, { status: params.row.status === 'published' ? 'archived' : 'published' }).then(() => setReloadKey((key) => key + 1)).catch((e: unknown) => setActionError(e instanceof ApiError ? e.message : 'Unable to update listing status.')) }}>{params.row.status === 'published' ? 'Archive' : 'Publish'}</Button>}
        </Stack>
      ),
    },
  ], [navigate, openMarketingTemplate, templateLoadingIds, user])

  const updateFilter = (key: FilterKey, value: string) => setFilters((current) => ({ ...current, [key]: value }))
  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPage(0)
    setAppliedFilters(filters)
  }
  const clearFilters = () => {
    setFilters(blankFilters)
    setAppliedFilters(blankFilters)
    setPage(0)
  }

  return (
    <AppShell>
      <Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>
        {/* Header */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'flex-start' } }}>
          <Stack spacing={0.75}>
            <Typography variant="overline" color="primary.main" sx={{ fontWeight: 700, letterSpacing: '0.12em' }}>PROPERTY INVENTORY</Typography>
            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '2rem', sm: '2.75rem' }, letterSpacing: '-0.04em' }}>Find your next condo</Typography>
            <Typography color="text.secondary">Search the inventory by property, dimensions, and price.</Typography>
          </Stack>
          {user ? <Stack direction="row" spacing={1}><Button onClick={() => navigate('/staff')}>Staff tools</Button><Button variant="contained" onClick={() => navigate('/condos/new')}>+ Add Condo</Button></Stack> : <Button onClick={() => navigate('/staff/login')}>Staff sign in</Button>}
        </Stack>

        <Card component="form" onSubmit={applyFilters} sx={{ mb: 3 }}>
          <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: { xs: 2, md: 3 } } }}>
            <Stack spacing={2.25}>
              <TextField label="Search property, condo, or owner" value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} fullWidth />
              <Grid container spacing={1.5}>
                {([
                  ['minPrice', 'Min price'], ['maxPrice', 'Max price'], ['minBedrooms', 'Min bedrooms'], ['maxBedrooms', 'Max bedrooms'],
                  ['minBathrooms', 'Min bathrooms'], ['maxBathrooms', 'Max bathrooms'], ['minSize', 'Min size (m²)'], ['maxSize', 'Max size (m²)'],
                ] as const).map(([key, label]) => (
                  <Grid key={key} size={{ xs: 6, sm: 3 }}><TextField label={label} type="number" slotProps={{ htmlInput: { min: 0 } }} value={filters[key]} onChange={(event) => updateFilter(key, event.target.value)} fullWidth /></Grid>
                ))}
              </Grid>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between' }}>
                <FormControl sx={{ minWidth: { sm: 230 } }} size="small">
                  <InputLabel id="sort-label">Sort by</InputLabel>
                  <Select labelId="sort-label" label="Sort by" value={sort} onChange={(event) => { setSort(event.target.value as SortChoice); setPage(0) }}>
                    <MenuItem value="newest">Newest first</MenuItem>
                    <MenuItem value="price-asc">Price: low to high</MenuItem>
                    <MenuItem value="price-desc">Price: high to low</MenuItem>
                    <MenuItem value="size-asc">Size: small to large</MenuItem>
                    <MenuItem value="size-desc">Size: large to small</MenuItem>
                  </Select>
                </FormControl>
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                  <Button type="button" variant="text" onClick={clearFilters}>Clear</Button>
                  <Button type="submit" variant="contained">Apply filters</Button>
                </Stack>
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        {error && !loading ? <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}
        {actionError ? <Alert severity="error" onClose={() => setActionError(null)} sx={{ mb: 2 }}>{actionError}</Alert> : null}
        {!error && loading && rows.length === 0 ? <LoadingState /> : null}
        {!error && !loading && rows.length === 0 ? <Alert severity="info" sx={{ mb: 2 }}>No condos match your current filters.</Alert> : null}
        {(rows.length > 0 || loading) && !error ? (
          <Box sx={{ width: '100%', overflow: 'auto', bgcolor: 'background.paper', border: '1px solid #e5e7eb', borderRadius: 3 }}>
            <DataGrid
              autoHeight rows={rows} columns={columns} getRowId={(row) => row.id} loading={loading} rowCount={total}
              paginationMode="server" paginationModel={{ page, pageSize }}
              onPaginationModelChange={(model) => { setPage(model.page); setPageSize(model.pageSize) }}
              pageSizeOptions={[10, 25, 50, 100]} onRowClick={(params) => navigate(`/condos/${encodeURIComponent(params.id.toString())}`)}
              sx={{ minWidth: 900, border: 0, '& .MuiDataGrid-row': { cursor: 'pointer' } }}
              localeText={{ noRowsLabel: 'No condos match your filters.' }}
            />
          </Box>
        ) : null}
        {!loading && !error && total > 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{total.toLocaleString()} listings found · Select a row for full details</Typography> : null}
      </Container>
      <Dialog open={marketingTemplateContent !== null} onClose={closeMarketingTemplate} fullWidth maxWidth="md">
        <DialogTitle>Generated marketing post</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel id="post-template-label">Post template</InputLabel>
            <Select labelId="post-template-label" label="Post template" value={selectedTemplateId} disabled={Boolean(postListingId && templateLoadingIds.has(postListingId))} onChange={(event) => { void selectPostTemplate(event.target.value) }}>
              {postTemplates.map((template) => <MenuItem key={template.id} value={template.id}>{template.name}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={10}
            value={marketingTemplateDraft}
            onChange={(event) => setMarketingTemplateDraft(event.target.value)}
            sx={{ mt: 1 }}
            slotProps={{ htmlInput: { 'aria-label': 'Facebook marketing template content' } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeMarketingTemplate}>Close</Button>
          <Button variant="contained" disabled={Boolean(postListingId && templateLoadingIds.has(postListingId))} onClick={() => { void copyMarketingTemplate() }}>Copy</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </AppShell>
  )
}
