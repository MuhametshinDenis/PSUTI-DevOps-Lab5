import { ApiError, readErrorEnvelope } from '@/lib/api/errors'
import type {
  AnalyticsParams,
  ArtistCreate,
  ArtistOut,
  BulkOut,
  BulkRequest,
  Catalog,
  AgeRating,
  DistrictCode,
  EventAnalyticsOut,
  EventCreate,
  EventListParams,
  EventOut,
  EventPatch,
  GenreCode,
  HealthOut,
  MetaOut,
  Page,
  ReservationAnalyticsOut,
  ReservationCreate,
  ReservationListParams,
  ReservationOut,
  SeriesCreate,
  SeriesOut,
  SummaryOut,
  VenueListParams,
  VenueOut,
  VenueWrite,
} from '@/types/api'

type QueryValue = string | number | boolean | null | undefined

export function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  if (init.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Failed to reach the server')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      throw new ApiError(response.status, 'HTTP_ERROR', 'Server returned a non-JSON response')
    }
  }

  if (!response.ok) {
    const envelope = readErrorEnvelope(payload)
    throw new ApiError(
      response.status,
      envelope?.code ?? 'HTTP_ERROR',
      envelope?.message ?? `HTTP ${response.status}`,
      envelope?.details ?? {},
    )
  }

  return payload as T
}

const root = '/api/v1'

export const api = {
  meta: () => request<MetaOut>(`${root}/meta`),
  summary: () => request<SummaryOut>(`${root}/dataset/summary`),
  genres: () => request<Catalog<GenreCode>>(`${root}/meta/genres`),
  districts: () => request<Catalog<DistrictCode>>(`${root}/meta/districts`),
  ageRatings: () => request<Catalog<AgeRating>>(`${root}/meta/age-ratings`),
  healthReady: () => request<HealthOut>('/health/ready'),
  healthLive: () => request<HealthOut>('/health/live'),

  events: (params: EventListParams = {}) =>
    request<Page<EventOut>>(`${root}/events${toQuery({ include: 'venue,artist', ...params })}`),
  event: (id: string) =>
    request<EventOut>(`${root}/events/${id}${toQuery({ include: 'venue,artist' })}`),
  createEvent: (body: EventCreate) =>
    request<EventOut>(`${root}/events`, { method: 'POST', body: JSON.stringify(body) }),
  updateEvent: (id: string, body: EventPatch) =>
    request<EventOut>(`${root}/events/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteEvent: (id: string) => request<void>(`${root}/events/${id}`, { method: 'DELETE' }),
  bulkEvents: (body: BulkRequest, idempotencyKey?: string) =>
    request<BulkOut>(`${root}/events/bulk`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }),

  venues: (params: VenueListParams = {}) =>
    request<Page<VenueOut>>(`${root}/venues${toQuery({ ...params })}`),
  venue: (id: string) => request<VenueOut>(`${root}/venues/${id}`),
  createVenue: (body: VenueWrite) =>
    request<VenueOut>(`${root}/venues`, { method: 'POST', body: JSON.stringify(body) }),
  updateVenue: (id: string, body: VenueWrite) =>
    request<VenueOut>(`${root}/venues/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteVenue: (id: string) => request<void>(`${root}/venues/${id}`, { method: 'DELETE' }),

  artists: (params: { page?: number; page_size?: number; q?: string } = {}) =>
    request<Page<ArtistOut>>(`${root}/artists${toQuery(params)}`),
  createArtist: (body: ArtistCreate) =>
    request<ArtistOut>(`${root}/artists`, { method: 'POST', body: JSON.stringify(body) }),

  series: (params: { page?: number; page_size?: number; q?: string } = {}) =>
    request<Page<SeriesOut>>(`${root}/series${toQuery(params)}`),
  createSeries: (body: SeriesCreate) =>
    request<SeriesOut>(`${root}/series`, { method: 'POST', body: JSON.stringify(body) }),

  reservations: (params: ReservationListParams = {}) =>
    request<Page<ReservationOut>>(`${root}/reservations${toQuery({ ...params })}`),
  createReservation: (body: ReservationCreate, idempotencyKey: string) =>
    request<ReservationOut>(`${root}/reservations`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  cancelReservation: (id: string) =>
    request<ReservationOut>(`${root}/reservations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled' }),
    }),

  eventAnalytics: (params: AnalyticsParams = {}) =>
    request<EventAnalyticsOut>(`${root}/analytics/events${toQuery({ ...params })}`),
  reservationAnalytics: (params: AnalyticsParams = {}) =>
    request<ReservationAnalyticsOut>(`${root}/analytics/reservations${toQuery({ ...params })}`),
}

export async function fetchAllPages<T>(
  load: (page: number) => Promise<Page<T>>,
  maxPages = 15,
): Promise<{ items: T[]; total: number; truncated: boolean }> {
  const first = await load(1)
  const items = [...first.data]
  const total = first.meta.total
  const pageSize = first.meta.page_size
  const pages = Math.min(maxPages, Math.ceil(total / pageSize))
  for (let page = 2; page <= pages; page += 1) {
    const next = await load(page)
    items.push(...next.data)
  }
  return { items, total, truncated: items.length < total }
}
