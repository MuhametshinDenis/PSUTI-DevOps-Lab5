export const GENRE_CODES = [
  'concert',
  'theatre',
  'standup',
  'lecture',
  'exhibition',
  'festival',
  'cinema',
  'workshop',
  'excursion',
] as const

export const DISTRICT_CODES = ['AVIA', 'VAH', 'KIR', 'MOS', 'NSAV', 'PRIV', 'SOV'] as const

export const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'archived'] as const

export const RESERVATION_STATUSES = ['confirmed', 'cancelled'] as const

export const AGE_RATINGS = [0, 6, 12, 16, 18] as const

export type GenreCode = (typeof GENRE_CODES)[number]
export type DistrictCode = (typeof DISTRICT_CODES)[number]
export type EventStatus = (typeof EVENT_STATUSES)[number]
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number]
export type AgeRating = (typeof AGE_RATINGS)[number]

export interface PageMeta {
  page: number
  page_size: number
  total: number
}

export interface Page<T> {
  data: T[]
  meta: PageMeta
}

export interface CatalogItem<TCode extends string | number> {
  code: TCode
  name: string
}

export interface Catalog<TCode extends string | number> {
  data: CatalogItem<TCode>[]
}

export interface ArtistOut {
  id: string
  created_at: string
  updated_at: string
  name: string
  description: string | null
  primary_genre_code: GenreCode | null
  image_url: string | null
}

export interface ArtistCreate {
  name: string
  description?: string | null
  primary_genre_code?: GenreCode | null
  image_url?: string | null
}

export interface VenueOut {
  id: string
  created_at: string
  updated_at: string
  name: string
  city: string
  district_code: DistrictCode
  street: string
  house: string
  formatted_address: string
  latitude: number | null
  longitude: number | null
  capacity: number
  description: string | null
}

export interface VenueWrite {
  name: string
  city: 'Казань'
  district_code: DistrictCode
  street: string
  house: string
  formatted_address: string
  latitude?: number | null
  longitude?: number | null
  capacity: number
  description?: string | null
}

export interface SeriesOut {
  id: string
  created_at: string
  updated_at: string
  name: string
  description: string | null
}

export interface SeriesCreate {
  name: string
  description?: string | null
}

export interface EventOut {
  id: string
  created_at: string
  updated_at: string
  title: string
  description: string | null
  artist_id: string
  venue_id: string
  series_id: string | null
  genre_code: GenreCode
  starts_at: string
  ends_at: string
  price_rub: number
  age_rating: AgeRating
  ticket_quota: number
  status: EventStatus
  tags: string[]
  sold_tickets: number
  available_tickets: number
  occupancy_percent: number
  venue?: VenueOut | null
  artist?: ArtistOut | null
  distance_m?: number | null
}

export interface EventCreate {
  title: string
  description?: string | null
  artist_id: string
  venue_id: string
  series_id?: string | null
  genre_code: GenreCode
  starts_at: string
  ends_at: string
  price_rub: number
  age_rating: AgeRating
  ticket_quota: number
  status: EventStatus
  tags?: string[]
}

export type EventPatch = Partial<EventCreate>

export interface ReservationOut {
  id: string
  created_at: string
  updated_at: string
  event_id: string
  quantity: number
  unit_price_rub: number
  total_price_rub: number
  status: ReservationStatus
  booked_at: string
  cancelled_at: string | null
}

export interface ReservationCreate {
  event_id: string
  quantity: number
}

export interface BulkCreate {
  op: 'create'
  fields: EventCreate
}

export interface BulkOut {
  dry_run: boolean
  created: number
  updated: number
  archived: number
  changes: unknown[]
  errors: BulkError[]
  operation_index_base: number
}

export interface BulkError {
  operation_index: number
  code: string
  message: string
  details: Record<string, unknown>
}

export interface BulkRequest {
  dry_run?: boolean
  operations: BulkCreate[]
}

export interface DatasetCounts {
  artists: number
  venues: number
  series: number
  events: number
  reservations: number
}

export interface ControlPoint {
  latitude: number
  longitude: number
  radius_m: number
}

export interface ApiLimits {
  page_size: number
  bulk_operations: number
  geojson_features: number
}

export interface DatasetOut {
  schema_version: string
  dataset_id: string
  dataset_kind: 'sample' | 'student_created' | 'imported'
  sample_seed_version: string | null
  reference_time: string
  created_at: string
  source_dataset_id: string | null
  description: string | null
}

export interface MetaOut {
  backend_version: string
  api_version: 'v1'
  schema_version: string
  reference_time: string
  dataset: DatasetOut
  features: string[]
  limits: ApiLimits
  control_point: ControlPoint
}

export interface SummaryOut extends MetaOut {
  counts: DatasetCounts
  postgres_major: number
  postgis_major_minor: string
}

export interface AnalyticsMeta {
  group_by: string
  timezone: 'Europe/Moscow'
  metrics: string[]
}

export interface EventAnalyticsGroup {
  group_key: string
  group_label: string
  event_count?: number
  avg_price_rub?: number | null
  median_price_rub?: number | null
  min_price_rub?: number | null
  max_price_rub?: number | null
  ticket_quota?: number
  sold_tickets?: number
  occupancy_percent?: number | null
}

export interface EventAnalyticsOut {
  data: EventAnalyticsGroup[]
  meta: AnalyticsMeta
}

export interface ReservationAnalyticsGroup {
  group_key: string
  group_label: string
  sold_tickets?: number
  reservation_count?: number
  revenue_rub?: number
  cancelled_count?: number
}

export interface ReservationAnalyticsOut {
  data: ReservationAnalyticsGroup[]
  meta: AnalyticsMeta
}

export interface HealthOut {
  status: string
}

export interface ErrorDetails {
  errors?: Array<BulkError | { location?: Array<string | number>; code?: string; message?: string }>
  event_id?: string
  requested?: number
  available?: number
  [key: string]: unknown
}

export interface EventListParams {
  page?: number
  page_size?: number
  q?: string
  artist_id?: string
  venue_id?: string
  series_id?: string
  genre_code?: GenreCode
  district_code?: DistrictCode
  status?: EventStatus
  starts_from?: string
  starts_to?: string
  sort?: string
  include?: string
}

export interface VenueListParams {
  page?: number
  page_size?: number
  q?: string
  district_code?: DistrictCode
  capacity_min?: number
  has_coordinates?: boolean
  sort?: string
}

export interface ReservationListParams {
  page?: number
  page_size?: number
  event_id?: string
  status?: ReservationStatus
  booked_from?: string
  booked_to?: string
  sort?: string
}

export interface AnalyticsParams {
  group_by?: string
  metrics?: string
  status?: EventStatus
  genre_code?: GenreCode
  district_code?: DistrictCode
  venue_id?: string
  artist_id?: string
  starts_from?: string
  starts_to?: string
  interval?: 'day' | 'week' | 'month'
}
