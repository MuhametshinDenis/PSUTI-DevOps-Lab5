import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Pagination } from '@/components/common/pagination'
import { QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { VenueFormDialog } from '@/features/venues/venue-form'
import { useDistricts } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { formatNumber } from '@/lib/format'

export function VenuesPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [creating, setCreating] = useState(false)
  const districts = useDistricts()
  const page = Number(params.get('page') ?? '1') || 1
  const district = params.get('district') ?? ''
  const coordinates = params.get('coordinates') ?? ''

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setParams((current) => {
        const next = new URLSearchParams(current)
        if (query) next.set('q', query)
        else next.delete('q')
        if ((current.get('q') ?? '') !== query) next.delete('page')
        return next
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query, setParams])

  function setFilter(key: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    })
  }

  const venues = useQuery({
    queryKey: ['venues', 'list', { page, q: params.get('q') ?? '', district, coordinates }],
    queryFn: () =>
      api.venues({
        page,
        page_size: 12,
        q: params.get('q') ?? undefined,
        district_code: (district || undefined) as never,
        has_coordinates: coordinates === '' ? undefined : coordinates === 'yes',
        sort: 'name',
      }),
  })

  const districtName = new Map((districts.data?.data ?? []).map((item) => [item.code, item.name]))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">
          Площадки Казани. Координаты необязательны и не вычисляются из адреса.
        </p>
        <Button onClick={() => setCreating(true)}>Новая площадка</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Input value={query} placeholder="Поиск по названию и описанию" onChange={(event) => setQuery(event.target.value)} />
        <Select value={district} onChange={(event) => setFilter('district', event.target.value)}>
          <option value="">Все районы</option>
          {(districts.data?.data ?? []).map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select value={coordinates} onChange={(event) => setFilter('coordinates', event.target.value)}>
          <option value="">Координаты: все</option>
          <option value="yes">Только с координатами</option>
          <option value="no">Без координат</option>
        </Select>
      </div>
      <QueryView
        isLoading={venues.isLoading}
        error={venues.error}
        isEmpty={(venues.data?.data.length ?? 0) === 0}
        emptyTitle="Площадок нет"
        emptyText="Каталог пуст или фильтр ничего не нашёл."
        onRetry={() => void venues.refetch()}
        emptyAction={<Button onClick={() => setCreating(true)}>Добавить площадку</Button>}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(venues.data?.data ?? []).map((venue) => (
            <Link key={venue.id} to={`/venues/${venue.id}`} className="rounded-3xl border border-line bg-surface/80 p-5 transition hover:border-accent/40">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{venue.name}</h2>
                <Badge tone={venue.latitude == null ? 'warn' : 'accent'}>
                  {venue.latitude == null ? 'Без точки' : 'Есть координаты'}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted">{venue.formatted_address}</p>
              <p className="mt-3 text-sm">{districtName.get(venue.district_code) ?? venue.district_code}</p>
              <p className="mt-1 text-sm text-muted">Вместимость {formatNumber(venue.capacity)}</p>
            </Link>
          ))}
        </div>
        <div className="mt-5">
          <Pagination
            page={venues.data?.meta.page ?? page}
            pageSize={venues.data?.meta.page_size ?? 12}
            total={venues.data?.meta.total ?? 0}
            onPage={(next) => setFilter('page', String(next))}
          />
        </div>
      </QueryView>
      {creating ? <VenueFormDialog open onOpenChange={setCreating} /> : null}
    </div>
  )
}
