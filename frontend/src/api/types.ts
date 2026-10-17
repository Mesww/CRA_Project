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

export type CondoSortBy = 'id' | 'price' | 'size'
export type CondoSortOrder = 'asc' | 'desc'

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
