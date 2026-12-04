import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Panel } from '@/components/common/panel'
import { QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EventFormDialog } from '@/features/events/event-form'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { EVENT_STATUS_LABEL, ageLabel, formatDateTime, formatMoney, formatNumber, formatPercent } from '@/lib/format'

export function EventDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const event = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => api.event(id),
    enabled: Boolean(id),
  })

  const remove = useMutation({
    mutationFn: () => api.deleteEvent(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      navigate('/events')
    },
    onError: (error) => setDeleteError(isApiError(error) ? error.localized : 'Не удалось удалить событие'),
  })

  return (
    <QueryView
      isLoading={event.isLoading}
      error={event.error}
      isEmpty={!event.data}
      emptyTitle="Событие не найдено"
      emptyText="Проверьте ссылку: идентификатор должен быть UUID из API."
      onRetry={() => void event.refetch()}
    >
      {event.data ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge tone="accent">{event.data.genre_code}</Badge>
                <h2 className="mt-3 text-2xl font-semibold">{event.data.title}</h2>
                <p className="mt-2 text-sm text-muted">{event.data.description || 'Описание не заполнено'}</p>
              </div>
              <Badge>{EVENT_STATUS_LABEL[event.data.status]}</Badge>
            </div>
            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Начало</dt>
                <dd>{formatDateTime(event.data.starts_at)}</dd>
              </div>
              <div>
                <dt className="text-muted">Окончание</dt>
                <dd>{formatDateTime(event.data.ends_at)}</dd>
              </div>
              <div>
                <dt className="text-muted">Цена</dt>
                <dd>{formatMoney(event.data.price_rub)}</dd>
              </div>
              <div>
                <dt className="text-muted">Возраст</dt>
                <dd>{ageLabel(event.data.age_rating)}</dd>
              </div>
              <div>
                <dt className="text-muted">Квота / продано / свободно</dt>
                <dd>
                  {formatNumber(event.data.ticket_quota)} / {formatNumber(event.data.sold_tickets)} / {formatNumber(event.data.available_tickets)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Заполняемость</dt>
                <dd>{formatPercent(event.data.occupancy_percent)}</dd>
              </div>
            </dl>
            {event.data.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {event.data.tags.map((tag) => (
                  <Badge key={tag}>{tag}</Badge>
                ))}
              </div>
            ) : null}
            <p className="mt-5 font-mono text-xs text-muted">{event.data.id}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => setEditing(true)}>Редактировать</Button>
              <Button variant="danger" onClick={() => { setDeleteError(''); setConfirming(true) }}>
                Удалить
              </Button>
              <Button variant="secondary" asChild>
                <Link to={`/bookings?event=${event.data.id}`}>Бронирования</Link>
              </Button>
            </div>
          </Panel>
          <div className="flex flex-col gap-5">
            <Panel title="Площадка">
              {event.data.venue ? (
                <Link to={`/venues/${event.data.venue.id}`} className="block hover:text-accent">
                  <p className="font-medium">{event.data.venue.name}</p>
                  <p className="mt-1 text-sm text-muted">{event.data.venue.formatted_address}</p>
                </Link>
              ) : (
                <p className="text-sm text-muted">Площадка не вложена в ответ.</p>
              )}
            </Panel>
            <Panel title="Артист">
              <p className="font-medium">{event.data.artist?.name ?? event.data.artist_id}</p>
              <p className="mt-1 font-mono text-xs text-muted">{event.data.artist_id}</p>
            </Panel>
          </div>
          {editing ? <EventFormDialog open onOpenChange={setEditing} event={event.data} /> : null}
          <Dialog open={confirming} onOpenChange={setConfirming} title="Удалить событие?">
            <p className="text-sm text-muted">
              Удаление запрещено, если есть хотя бы одно бронирование, включая отменённые. В этом случае отмените или архивируйте событие.
            </p>
            {deleteError ? <p className="mt-3 text-sm text-bad">{deleteError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)}>Оставить</Button>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Удалить
              </Button>
            </div>
          </Dialog>
        </div>
      ) : null}
    </QueryView>
  )
}
