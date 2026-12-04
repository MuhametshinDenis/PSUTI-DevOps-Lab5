import { useQuery } from '@tanstack/react-query'
import { api, fetchAllPages } from '@/lib/api/client'

export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: api.meta, staleTime: 60_000 })
}

export function useSummary() {
  return useQuery({ queryKey: ['summary'], queryFn: api.summary, staleTime: 15_000 })
}

export function useGenres() {
  return useQuery({ queryKey: ['genres'], queryFn: api.genres, staleTime: Infinity })
}

export function useDistricts() {
  return useQuery({ queryKey: ['districts'], queryFn: api.districts, staleTime: Infinity })
}

export function useAgeRatings() {
  return useQuery({ queryKey: ['age-ratings'], queryFn: api.ageRatings, staleTime: Infinity })
}

export function useArtistOptions() {
  return useQuery({
    queryKey: ['artists', 'options'],
    queryFn: () => fetchAllPages((page) => api.artists({ page, page_size: 100 }), 8),
  })
}

export function useVenueOptions() {
  return useQuery({
    queryKey: ['venues', 'options'],
    queryFn: () => fetchAllPages((page) => api.venues({ page, page_size: 100, sort: 'name' }), 8),
  })
}

export function useSeriesOptions() {
  return useQuery({
    queryKey: ['series', 'options'],
    queryFn: () => fetchAllPages((page) => api.series({ page, page_size: 100 }), 8),
  })
}

export function useEventCorpus() {
  return useQuery({
    queryKey: ['events', 'corpus'],
    queryFn: () =>
      fetchAllPages(
        (page) => api.events({ page, page_size: 100, sort: 'starts_at', include: 'venue,artist' }),
        15,
      ),
    staleTime: 30_000,
  })
}
