import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Pagination } from '@/components/common/pagination'
import { QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { EventFormDialog } from '@/features/events/event-form'
import { useDistricts, useGenres, useVenueOptions } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { EVENT_STATUS_LABEL, formatDateTime, formatMoney, formatPercent, inclusiveDateEnd, inclusiveDateStart } from '@/lib/format'
import type { EventStatus, GenreCode } from '@/types/api'

const SORTS = [
  { value: 'starts_at', label: 'Сначала ближайшие по дате' },
  { value: '-starts_at', label: 'Сначала поздние' },
  { value: 'title', label: 'Название А–Я' },
  { value: '-title', label: 'Название Я–А' },
  { value: 'price_rub', label: 'Цена по возрастанию' },
  { value: '-price_rub', label: 'Цена по убыванию' },
  { value: '-created_at', label: 'Сначала новые' },
]

function statusTone(status: EventStatus) {
  if (status === 'published') return 'good' as const
  if (status === 'cancelled') return 'bad' as const
  if (status === 'draft') return 'warn' as const
  return 'neutral' as const
}

export function EventsPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [creating, setCreating] = useState(false)
  const genres = useGenres()
  const districts = useDistricts()
  const venues = useVenueOptions()

  const page = Number(params.get('page') ?? '1') || 1
  const genre = params.get('genre') ?? ''
  const venue = params.get('venue') ?? ''
  const district = params.get('district') ?? ''
  const status = params.get('status') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const sort = params.get('sort') ?? 'starts_at'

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

  const events = useQuery({
    queryKey: ['events', 'list', { page, q: params.get('q') ?? '', genre, venue, district, status, from, to, sort }],
    queryFn: () =>
      api.events({
        page,
        page_size: 12,
        q: params.get('q') ?? undefined,
        genre_code: (genre || undefined) as GenreCode | undefined,
        venue_id: venue || undefined,
        district_code: (district || undefined) as never,
        status: (status || undefined) as EventStatus | undefined,
        starts_from: from ? inclusiveDateStart(from) : undefined,
        starts_to: to ? inclusiveDateEnd(to) : undefined,
        sort,
      }),
  })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">
          Каталог с серверной пагинацией, поиском и фильтрами. Пустая выборка — это пустой ответ API, а не заглушка.
        </p>
        <Button onClick={() => setCreating(true)}>Новое событие</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Input value={query} placeholder="Поиск по названию и описанию" onChange={(event) => setQuery(event.target.value)} />
        <Select value={genre} onChange={(event) => setFilter('genre', event.target.value)}>
          <option value="">Все жанры</option>
          {(genres.data?.data ?? []).map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select value={venue} onChange={(event) => setFilter('venue', event.target.value)}>
          <option value="">Все площадки</option>
          {(venues.data?.items ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select value={district} onChange={(event) => setFilter('district', event.target.value)}>
          <option value="">Все районы</option>
          {(districts.data?.data ?? []).map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(event) => setFilter('status', event.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(EVENT_STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Input type="date" value={from} onChange={(event) => setFilter('from', event.target.value)} aria-label="Дата с" />
        <Input type="date" value={to} onChange={(event) => setFilter('to', event.target.value)} aria-label="Дата по" />
        <Select value={sort} onChange={(event) => setFilter('sort', event.target.value)}>
          {SORTS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
      </div>

      <QueryView
        isLoading={events.isLoading}
        error={events.error}
        isEmpty={(events.data?.data.length ?? 0) === 0}
        emptyTitle="Событий не найдено"
        emptyText="Измените фильтры или создайте первое мероприятие. Сервер возвращает пустой список, если совпадений нет."
        onRetry={() => void events.refetch()}
        emptyAction={<Button onClick={() => setCreating(true)}>Создать событие</Button>}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(events.data?.data ?? []).map((event) => (
            <Link
              key={event.id}
              to={`/events/${event.id}`}
              className="group rounded-3xl border border-line bg-surface/80 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-accent/40"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold leading-snug group-hover:text-accent">{event.title}</h2>
                <Badge tone={statusTone(event.status)}>{EVENT_STATUS_LABEL[event.status]}</Badge>
              </div>
              <p className="mt-2 text-sm text-muted">{formatDateTime(event.starts_at)}</p>
              <p className="mt-1 text-sm">{event.venue?.name ?? 'Площадка'} · {event.artist?.name ?? 'Артист'}</p>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span>{formatMoney(event.price_rub)}</span>
                <span className="text-muted">{formatPercent(event.occupancy_percent)} занято</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-violet" style={{ width: `${Math.min(event.occupancy_percent, 100)}%` }} />
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-5">
          <Pagination
            page={events.data?.meta.page ?? page}
            pageSize={events.data?.meta.page_size ?? 12}
            total={events.data?.meta.total ?? 0}
            onPage={(next) => setFilter('page', String(next))}
          />
        </div>
      </QueryView>
      {creating ? <EventFormDialog open onOpenChange={setCreating} /> : null}
    </div>
  )
}
