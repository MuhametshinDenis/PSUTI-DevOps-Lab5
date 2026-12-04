import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Pagination } from '@/components/common/pagination'
import { Panel } from '@/components/common/panel'
import { QueryView } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { VenueFormDialog } from '@/features/venues/venue-form'
import { useDistricts } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { formatDateTime, formatNumber } from '@/lib/format'

function CoordinateSketch({ latitude, longitude }: { latitude: number; longitude: number }) {
  const west = 48.8
  const east = 49.4
  const south = 55.7
  const north = 55.9
  const x = ((longitude - west) / (east - west)) * 100
  const y = ((north - latitude) / (north - south)) * 100
  const inside = x >= 0 && x <= 100 && y >= 0 && y <= 100
  return (
    <div className="relative h-44 overflow-hidden rounded-2xl border border-line bg-[radial-gradient(circle_at_30%_20%,rgba(124,147,255,0.18),transparent_45%),#0c0f14]">
      <div className="absolute inset-4 rounded-2xl border border-dashed border-white/15" />
      {inside ? (
        <span
          className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet shadow-[0_0_0_6px_rgba(176,140,255,0.25)]"
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      ) : (
        <p className="absolute inset-x-4 bottom-4 text-xs text-muted">Точка вне схематичной рамки Казани. Это не ошибка адреса.</p>
      )}
    </div>
  )
}

export function VenueDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const districts = useDistricts()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const venue = useQuery({ queryKey: ['venues', 'detail', id], queryFn: () => api.venue(id), enabled: Boolean(id) })
  const events = useQuery({
    queryKey: ['events', 'by-venue', id, page],
    queryFn: () => api.events({ venue_id: id, page, page_size: 8, sort: 'starts_at', include: 'artist' }),
    enabled: Boolean(id),
  })

  const remove = useMutation({
    mutationFn: () => api.deleteVenue(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['venues'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      navigate('/venues')
    },
    onError: (error) => setDeleteError(isApiError(error) ? error.localized : 'Не удалось удалить площадку'),
  })

  const districtName = districts.data?.data.find((item) => item.code === venue.data?.district_code)?.name

  return (
    <QueryView
      isLoading={venue.isLoading}
      error={venue.error}
      isEmpty={!venue.data}
      emptyTitle="Площадка не найдена"
      emptyText="UUID отсутствует в каталоге."
      onRetry={() => void venue.refetch()}
    >
      {venue.data ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel title={venue.data.name}>
            <p className="text-sm text-muted">{venue.data.description || 'Описание не заполнено'}</p>
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-muted">Адрес</dt>
                <dd>{venue.data.formatted_address}</dd>
                <dd className="text-muted">{venue.data.city}, {venue.data.street}, {venue.data.house}</dd>
              </div>
              <div>
                <dt className="text-muted">Район</dt>
                <dd>{districtName ?? venue.data.district_code}</dd>
              </div>
              <div>
                <dt className="text-muted">Вместимость</dt>
                <dd>{formatNumber(venue.data.capacity)}</dd>
              </div>
              <div>
                <dt className="text-muted">Координаты</dt>
                <dd>
                  {venue.data.latitude == null || venue.data.longitude == null
                    ? 'Не заданы. Геопоиск эту площадку не увидит.'
                    : `${venue.data.latitude}, ${venue.data.longitude}`}
                </dd>
              </div>
            </dl>
            <p className="mt-4 font-mono text-xs text-muted">{venue.data.id}</p>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => setEditing(true)}>Редактировать</Button>
              <Button variant="danger" onClick={() => { setDeleteError(''); setConfirming(true) }}>Удалить</Button>
            </div>
          </Panel>
          <Panel title="Положение точки">
            {venue.data.latitude != null && venue.data.longitude != null ? (
              <>
                <CoordinateSketch latitude={venue.data.latitude} longitude={venue.data.longitude} />
                <p className="mt-3 text-xs text-muted">
                  Схема только показывает широту и долготу относительно рамки города. Маршрутов и геокодирования в API нет.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">Координаты не заданы, поэтому точка на схеме не строится.</p>
            )}
          </Panel>
          <Panel title="События площадки" className="lg:col-span-2">
            <QueryView
              isLoading={events.isLoading}
              error={events.error}
              isEmpty={(events.data?.data.length ?? 0) === 0}
              emptyTitle="Событий на площадке нет"
              emptyText="Список получен фильтром venue_id. Расписание не хранится отдельной сущностью."
              onRetry={() => void events.refetch()}
            >
              <div className="flex flex-col divide-y divide-line">
                {(events.data?.data ?? []).map((event) => (
                  <Link key={event.id} to={`/events/${event.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:text-accent">
                    <span>{event.title}</span>
                    <span className="text-sm text-muted">{formatDateTime(event.starts_at)}</span>
                  </Link>
                ))}
              </div>
              <div className="mt-4">
                <Pagination page={events.data?.meta.page ?? page} pageSize={events.data?.meta.page_size ?? 8} total={events.data?.meta.total ?? 0} onPage={setPage} />
              </div>
            </QueryView>
          </Panel>
          {editing ? <VenueFormDialog open onOpenChange={setEditing} venue={venue.data} /> : null}
          <Dialog open={confirming} onOpenChange={setConfirming} title="Удалить площадку?">
            <p className="text-sm text-muted">Если на площадке есть события, сервер вернёт отказ. Сначала уберите связанные мероприятия.</p>
            {deleteError ? <p className="mt-3 text-sm text-bad">{deleteError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)}>Оставить</Button>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>Удалить</Button>
            </div>
          </Dialog>
        </div>
      ) : null}
    </QueryView>
  )
}
