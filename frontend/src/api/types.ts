export interface ContactChannels {
  phone?: string
  line?: string
  email?: string
  facebook?: string
}

export interface CondoDetails {
  floor?: number
  furnished?: boolean
  amenities?: string[]
  view?: string
}

export interface CondoPhoto { id: string; url: string; position: number; isCover: boolean }

export interface CondoListing {
  id: string
  propertyCode: string
  condoName: string
  price: number
  bathrooms: number
  bedrooms: number
  size: number
  ownerName: string
  contactChannels: ContactChannels
  details: CondoDetails
  createdAt: string
  updatedAt: string
  status?: 'draft' | 'published' | 'archived'
  photos: CondoPhoto[]
  /** Location fields are optional for compatibility with older API responses. */
  latitude?: number | null
  longitude?: number | null
  googleMapsUrl?: string | null
}

export type StaffRole = 'admin' | 'moderator'
export interface StaffUser { role: StaffRole; id: string | null; username: string; mustChangePassword: boolean }
export interface PostTemplate { id: string; key: string; name: string; locale: string; content: string }
export interface ModeratorAccount { id: string; username: string; active: boolean; mustChangePassword: boolean; createdAt: string; updatedAt: string }

export interface CondoListResponse {
  data: CondoListing[]
  total: number
  limit: number
  offset: number
}

export interface MarketingTemplateResponse {
  content: string
}

export type CondoSortBy = 'id' | 'propertyCode' | 'condoName' | 'price' | 'bathrooms' | 'bedrooms' | 'size' | 'ownerName' | 'status' | 'createdAt'
export type CondoSortOrder = 'asc' | 'desc'

export type CondoFilterField = 'id' | 'propertyCode' | 'condoName' | 'price' | 'bedrooms' | 'bathrooms' | 'size' | 'ownerName' | 'createdAt' | 'status'
export type CondoFilterOperator = 'equals' | 'contains' | 'startsWith' | 'endsWith' | '=' | '!=' | '>' | '>=' | '<' | '<=' | 'is' | 'after' | 'onOrAfter' | 'before' | 'onOrBefore'
export interface CondoColumnFilter { field: CondoFilterField; operator: CondoFilterOperator; value: string }

export interface CondoListQuery {
  search?: string
  minPrice?: number
  maxPrice?: number
  minBedrooms?: number
  maxBedrooms?: number
  minBathrooms?: number
  maxBathrooms?: number
  minSize?: number
  maxSize?: number
  columnFilters?: CondoColumnFilter[]
  sortBy: CondoSortBy
  sortOrder: CondoSortOrder
  limit: number
  offset: number
}

export interface CreateCondoRequest {
  propertyCode: string
  condoName: string
  price: number
  size: number
  ownerName: string
  bathrooms?: number
  bedrooms?: number
  contactChannels?: ContactChannels
  details?: CondoDetails
  latitude?: number
  longitude?: number
  googleMapsUrl?: string
}

export interface UpdateCondoRequest {
  status?: 'draft' | 'published' | 'archived'
  propertyCode?: string
  condoName?: string
  price?: number
  bathrooms?: number
  bedrooms?: number
  size?: number
  ownerName?: string
  contactChannels?: ContactChannels
  details?: CondoDetails
  latitude?: number | null
  longitude?: number | null
  googleMapsUrl?: string | null
}

// Compatibility aliases used by the form layer.
export type CondoCreateInput = CreateCondoRequest
export type CondoUpdateInput = UpdateCondoRequest

export class ApiError extends Error {
  readonly status: number | undefined

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}
