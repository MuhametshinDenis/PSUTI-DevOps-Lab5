import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Bars } from '@/components/common/bars'
import { Panel } from '@/components/common/panel'
import { ErrorBlock, LoadingBlock } from '@/components/common/states'
import { useEventCorpus, useMeta } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import { findConflicts, findDuplicates, forecastReservations, rateEvents, recommendEvents } from '@/lib/insights'

export function AnalyticsPage() {
  const meta = useMeta()
  const corpus = useEventCorpus()
  const months = useQuery({
    queryKey: ['analytics', 'reservations', 'month'],
    queryFn: () => api.reservationAnalytics({ group_by: 'month', metrics: 'sold_tickets,revenue_rub' }),
  })
  const genres = useQuery({
    queryKey: ['analytics', 'events', 'genre'],
    queryFn: () => api.eventAnalytics({ group_by: 'genre', metrics: 'event_count,occupancy_percent' }),
  })

  if (meta.isLoading || corpus.isLoading) return <LoadingBlock label="Считаем показатели" />
  if (meta.error || corpus.error || !meta.data) {
    return <ErrorBlock error={meta.error ?? corpus.error} onRetry={() => { void meta.refetch(); void corpus.refetch() }} />
  }

  const reference = meta.data.reference_time
  const events = corpus.data?.items ?? []
  const ratings = rateEvents(events).slice(0, 8)
  const duplicates = findDuplicates(events)
  const conflicts = findConflicts(events)
  const picks = recommendEvents(events, reference)
  const forecast = forecastReservations(months.data?.data ?? [], reference)

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-sm text-muted">
        Жанры и помесячные продажи приходят готовыми агрегатами. Рейтинг, подбор, дубликаты, конфликты и прогноз считаются в браузере от {formatDateTime(reference)}, а не от часов компьютера.
        {corpus.data?.truncated ? ' Клиентские расчёты ограничены первыми 1500 событиями.' : ''}
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Жанры">
          {genres.isLoading ? <LoadingBlock /> : genres.error ? <ErrorBlock error={genres.error} /> : (
            <Bars
              items={(genres.data?.data ?? []).map((item) => ({
                key: item.group_key,
                label: item.group_label,
                value: item.event_count ?? 0,
                hint: formatPercent(item.occupancy_percent),
              }))}
            />
          )}
        </Panel>
        <Panel title="Прогноз продаж">
          {months.isLoading ? <LoadingBlock /> : months.error ? <ErrorBlock error={months.error} /> : (
            <>
              <Bars
                items={forecast.points.map((point) => ({
                  key: point.label,
                  label: point.projected ? `${point.label} · прогноз` : point.label,
                  value: point.value,
                }))}
              />
              <p className="mt-3 text-xs text-muted">{forecast.note}</p>
            </>
          )}
        </Panel>
        <Panel title="Рейтинг">
          {ratings.length === 0 ? <p className="text-sm text-muted">Опубликованных событий в загруженной выборке нет.</p> : (
            <div className="flex flex-col divide-y divide-line">
              {ratings.map((item, index) => (
                <Link key={item.event.id} to={`/events/${item.event.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-accent">
                  <span>{index + 1}. {item.event.title}</span>
                  <span className="text-muted">{formatNumber(item.event.sold_tickets)} · {formatPercent(item.event.occupancy_percent)}</span>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Подбор">
          {picks.length === 0 ? <p className="text-sm text-muted">Нет опубликованных событий со свободными билетами после точки отсчёта.</p> : (
            <div className="flex flex-col gap-3">
              {picks.map((item) => (
                <Link key={item.event.id} to={`/events/${item.event.id}`} className="rounded-2xl border border-line px-3 py-2 hover:border-accent/40">
                  <p className="text-sm font-medium">{item.event.title}</p>
                  <p className="text-xs text-muted">{item.reason}</p>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Похожие названия">
          {duplicates.length === 0 ? <p className="text-sm text-muted">Совпадений нормализованных названий нет.</p> : (
            <div className="flex flex-col gap-3 text-sm">
              {duplicates.map((group) => (
                <div key={group.key}>
                  <p className="font-medium">{group.title}</p>
                  <p className="text-xs text-muted">{group.events.map((event) => formatDateTime(event.starts_at)).join(' · ')}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Конфликты расписания">
          {conflicts.length === 0 ? <p className="text-sm text-muted">Пересечений черновиков и опубликованных событий на одной площадке нет.</p> : (
            <div className="flex flex-col gap-3 text-sm">
              {conflicts.slice(0, 12).map((item) => (
                <p key={`${item.left.id}-${item.right.id}`}>
                  {item.venueName}: {item.left.title} и {item.right.title}
                </p>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
