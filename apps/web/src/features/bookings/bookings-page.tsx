import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Pagination } from '@/components/common/pagination'
import { Panel } from '@/components/common/panel'
import { QueryView } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { RESERVATION_STATUS_LABEL, formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import type { ReservationStatus } from '@/types/api'

export function BookingsPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [eventId, setEventId] = useState(params.get('event') ?? '')
  const [quantity, setQuantity] = useState(1)
  const [formError, setFormError] = useState('')
  const page = Number(params.get('page') ?? '1') || 1
  const status = (params.get('status') ?? '') as ReservationStatus | ''
  const eventFilter = params.get('event') ?? ''
  const sort = params.get('sort') ?? '-booked_at'

  function setFilter(key: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    })
  }

  const bookings = useQuery({
    queryKey: ['reservations', { page, status, eventFilter, sort }],
    queryFn: () =>
      api.reservations({
        page,
        page_size: 20,
        status: status || undefined,
        event_id: eventFilter || undefined,
        sort,
      }),
  })

  const eventIds = useMemo(
    () => [...new Set((bookings.data?.data ?? []).map((item) => item.event_id))],
    [bookings.data],
  )
  const eventQueries = useQueries({
    queries: eventIds.map((id) => ({
      queryKey: ['events', 'detail', id],
      queryFn: () => api.event(id),
      staleTime: 60_000,
    })),
  })
  const titles = new Map(eventQueries.map((query) => [query.data?.id, query.data?.title]))

  const published = useQuery({
    queryKey: ['events', 'bookable'],
    queryFn: () => api.events({ status: 'published', page_size: 100, sort: 'starts_at', include: 'venue' }),
    enabled: creating,
  })

  const create = useMutation({
    mutationFn: () => api.createReservation({ event_id: eventId, quantity }, crypto.randomUUID()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] })
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      await queryClient.invalidateQueries({ queryKey: ['analytics'] })
      setCreating(false)
      setFormError('')
    },
    onError: (error) => setFormError(isApiError(error) ? error.localized : 'Не удалось создать бронь'),
  })

  const cancel = useMutation({
    mutationFn: (id: string) => api.cancelReservation(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] })
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      await queryClient.invalidateQueries({ queryKey: ['analytics'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
    },
  })

  const selected = published.data?.data.find((event) => event.id === eventId)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">
          Бронь хранит цену на момент создания. Изменить можно только статус на «отменено»: количество и событие сервер не принимает.
        </p>
        <Button onClick={() => setCreating(true)}>Новая бронь</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Select value={status} onChange={(event) => setFilter('status', event.target.value)}>
          <option value="">Все статусы</option>
          <option value="confirmed">Подтверждённые</option>
          <option value="cancelled">Отменённые</option>
        </Select>
        <Input
          placeholder="UUID события"
          value={eventFilter}
          onChange={(event) => setFilter('event', event.target.value.trim())}
        />
        <Select value={sort} onChange={(event) => setFilter('sort', event.target.value)}>
          <option value="-booked_at">Сначала новые</option>
          <option value="booked_at">Сначала старые</option>
          <option value="-total_price_rub">Сумма по убыванию</option>
          <option value="-quantity">Количество по убыванию</option>
        </Select>
      </div>
      <QueryView
        isLoading={bookings.isLoading}
        error={bookings.error}
        isEmpty={(bookings.data?.data.length ?? 0) === 0}
        emptyTitle="Бронирований нет"
        emptyText="Фильтр пуст или в наборе ещё нет броней. Новую бронь можно создать только для опубликованного события."
        onRetry={() => void bookings.refetch()}
      >
        <Panel>
          <div className="flex flex-col divide-y divide-line">
            {(bookings.data?.data ?? []).map((booking) => (
              <div key={booking.id} className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/events/${booking.event_id}`} className="font-medium hover:text-accent">
                      {titles.get(booking.event_id) ?? 'Событие'}
                    </Link>
                    <Badge tone={booking.status === 'confirmed' ? 'good' : 'neutral'}>
                      {RESERVATION_STATUS_LABEL[booking.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {formatNumber(booking.quantity)} × {formatMoney(booking.unit_price_rub)} = {formatMoney(booking.total_price_rub)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Создано {formatDateTime(booking.booked_at)}
                    {booking.cancelled_at ? ` · отменено ${formatDateTime(booking.cancelled_at)}` : ''}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted">{booking.id}</p>
                </div>
                {booking.status === 'confirmed' ? (
                  <Button variant="secondary" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(booking.id)}>
                    Отменить бронь
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          {cancel.error ? <p className="mt-3 text-sm text-bad">{isApiError(cancel.error) ? cancel.error.localized : 'Не удалось отменить'}</p> : null}
          <div className="mt-4">
            <Pagination
              page={bookings.data?.meta.page ?? page}
              pageSize={bookings.data?.meta.page_size ?? 20}
              total={bookings.data?.meta.total ?? 0}
              onPage={(next) => setFilter('page', String(next))}
            />
          </div>
        </Panel>
      </QueryView>

      <Dialog open={creating} onOpenChange={setCreating} title="Новая бронь" description="Каждая попытка получает новый Idempotency-Key. Повтор того же ключа вернул бы исходный ответ.">
        <div className="grid gap-3">
          <Field label="Опубликованное событие">
            <Select value={eventId} onChange={(event) => setEventId(event.target.value)}>
              <option value="">Выберите</option>
              {(published.data?.data ?? []).map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title} · свободно {event.available_tickets}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Количество" hint={selected ? `Свободно ${selected.available_tickets}, цена ${formatMoney(selected.price_rub)}` : 'Цена фиксируется сервером'}>
            <Input type="number" min={1} step={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
          </Field>
          {(published.data?.meta.total ?? 0) > 100 ? (
            <p className="text-xs text-muted">В списке первая сотня опубликованных событий. Остальные можно забронировать из карточки, скопировав UUID в фильтр после создания через API-совместимую форму: вставьте UUID в поле выбора, если его нет в списке, форма его не примет. Откройте событие и создайте бронь с фильтром позже.</p>
          ) : null}
        </div>
        {formError ? <p className="mt-3 text-sm text-bad">{formError}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setCreating(false)}>Закрыть</Button>
          <Button disabled={!eventId || quantity < 1 || create.isPending} onClick={() => create.mutate()}>
            Забронировать
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
