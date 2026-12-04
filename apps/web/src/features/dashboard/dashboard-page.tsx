import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Bars } from '@/components/common/bars'
import { Panel } from '@/components/common/panel'
import { ErrorBlock, LoadingBlock } from '@/components/common/states'
import { useMeta, useSummary } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { formatDateTime, formatMoney, formatNumber, formatPercent } from '@/lib/format'

export function DashboardPage() {
  const summary = useSummary()
  const meta = useMeta()
  const reference = meta.data?.reference_time
  const genres = useQuery({
    queryKey: ['analytics', 'events', 'genre'],
    queryFn: () => api.eventAnalytics({ group_by: 'genre', metrics: 'event_count,sold_tickets' }),
  })
  const totals = useQuery({
    queryKey: ['analytics', 'events', 'none'],
    queryFn: () => api.eventAnalytics({ group_by: 'none' }),
  })
  const reservations = useQuery({
    queryKey: ['analytics', 'reservations', 'none'],
    queryFn: () => api.reservationAnalytics({ group_by: 'none' }),
  })
  const upcoming = useQuery({
    queryKey: ['events', 'upcoming', reference],
    enabled: Boolean(reference),
    queryFn: () =>
      api.events({
        status: 'published',
        starts_from: reference,
        sort: 'starts_at',
        page_size: 5,
        include: 'venue',
      }),
  })
  const popular = useQuery({
    queryKey: ['events', 'popular-window'],
    queryFn: () => api.events({ status: 'published', page_size: 100, sort: '-starts_at', include: 'venue' }),
  })

  if (summary.isLoading || meta.isLoading) return <LoadingBlock />
  if (summary.error || meta.error) {
    return <ErrorBlock error={summary.error ?? meta.error} onRetry={() => { void summary.refetch(); void meta.refetch() }} />
  }

  const counts = summary.data?.counts
  const overall = totals.data?.data[0]
  const sales = reservations.data?.data[0]
  const ranked = [...(popular.data?.data ?? [])].sort((left, right) => right.sold_tickets - left.sold_tickets).slice(0, 5)

  const cards = [
    ['События', counts?.events],
    ['Площадки', counts?.venues],
    ['Бронирования', counts?.reservations],
    ['Артисты', counts?.artists],
  ] as const

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-sm text-muted">
        Счётчики взяты из сводки набора, ближайшие события отфильтрованы от учебной точки отсчёта{' '}
        {formatDateTime(reference)}. Популярность посчитана на клиенте по проданным билетам среди загруженной страницы опубликованных событий.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <Panel key={label}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{formatNumber(value)}</p>
          </Panel>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Сводка">
          <dl className="grid gap-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Средняя цена</dt><dd>{formatMoney(overall?.avg_price_rub)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Заполняемость</dt><dd>{formatPercent(overall?.occupancy_percent)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Продано билетов</dt><dd>{formatNumber(overall?.sold_tickets)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Выручка броней</dt><dd>{formatMoney(sales?.revenue_rub)}</dd></div>
          </dl>
        </Panel>
        <Panel title="События по жанрам" className="lg:col-span-2">
          {genres.isLoading ? <LoadingBlock /> : genres.error ? <ErrorBlock error={genres.error} /> : (
            <Bars
              items={(genres.data?.data ?? []).map((item) => ({
                key: item.group_key,
                label: item.group_label,
                value: item.event_count ?? 0,
              }))}
            />
          )}
        </Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Ближайшие">
          {upcoming.isLoading ? <LoadingBlock /> : upcoming.error ? <ErrorBlock error={upcoming.error} /> : (upcoming.data?.data.length ?? 0) === 0 ? (
            <p className="text-sm text-muted">После точки отсчёта опубликованных событий нет.</p>
          ) : (
            <div className="flex flex-col divide-y divide-line">
              {upcoming.data?.data.map((event) => (
                <Link key={event.id} to={`/events/${event.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-accent">
                  <span>{event.title}</span>
                  <span className="text-xs text-muted">{formatDateTime(event.starts_at)}</span>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Популярные">
          {popular.isLoading ? <LoadingBlock /> : ranked.length === 0 ? (
            <p className="text-sm text-muted">Опубликованных событий нет.</p>
          ) : (
            <div className="flex flex-col divide-y divide-line">
              {ranked.map((event) => (
                <Link key={event.id} to={`/events/${event.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-accent">
                  <span>{event.title}</span>
                  <span className="text-xs text-muted">{formatNumber(event.sold_tickets)} бил.</span>
                </Link>
              ))}
            </div>
          )}
          {(popular.data?.meta.total ?? 0) > 100 ? (
            <p className="mt-3 text-xs text-muted">Рейтинг посчитан по 100 событиям, не по всему каталогу.</p>
          ) : null}
        </Panel>
      </div>
    </div>
  )
}
