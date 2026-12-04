import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, TextArea } from '@/components/ui/field'
import { eventFormSchema, formErrors, toEventPayload, type EventFormValues } from '@/features/events/schemas'
import { useAgeRatings, useArtistOptions, useGenres, useSeriesOptions, useVenueOptions } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { isoToMoscowInput } from '@/lib/format'
import type { EventOut } from '@/types/api'

const emptyValues: EventFormValues = {
  title: '',
  description: '',
  artist_id: '',
  venue_id: '',
  series_id: '',
  genre_code: 'concert',
  starts_at: '',
  ends_at: '',
  price_rub: 0,
  age_rating: 0,
  ticket_quota: 1,
  status: 'draft',
  tags: '',
}

function valuesFromEvent(event: EventOut): EventFormValues {
  return {
    title: event.title,
    description: event.description ?? '',
    artist_id: event.artist_id,
    venue_id: event.venue_id,
    series_id: event.series_id ?? '',
    genre_code: event.genre_code,
    starts_at: isoToMoscowInput(event.starts_at),
    ends_at: isoToMoscowInput(event.ends_at),
    price_rub: event.price_rub,
    age_rating: event.age_rating,
    ticket_quota: event.ticket_quota,
    status: event.status,
    tags: event.tags.join(', '),
  }
}

export function EventFormDialog({
  open,
  onOpenChange,
  event,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  event?: EventOut
}) {
  const queryClient = useQueryClient()
  const genres = useGenres()
  const ages = useAgeRatings()
  const artists = useArtistOptions()
  const venues = useVenueOptions()
  const series = useSeriesOptions()
  const [values, setValues] = useState<EventFormValues>(event ? valuesFromEvent(event) : emptyValues)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [artistName, setArtistName] = useState('')
  const [seriesName, setSeriesName] = useState('')

  const save = useMutation({
    mutationFn: async (payload: ReturnType<typeof toEventPayload>) => {
      if (event) return api.updateEvent(event.id, payload)
      return api.createEvent(payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      await queryClient.invalidateQueries({ queryKey: ['analytics'] })
      onOpenChange(false)
    },
    onError: (error) => setServerError(isApiError(error) ? error.localized : 'Не удалось сохранить событие'),
  })

  const createArtist = useMutation({
    mutationFn: () => api.createArtist({ name: artistName.trim() }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['artists'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      setValues((current) => ({ ...current, artist_id: created.id }))
      setArtistName('')
    },
  })

  const createSeries = useMutation({
    mutationFn: () => api.createSeries({ name: seriesName.trim() }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['series'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      setValues((current) => ({ ...current, series_id: created.id }))
      setSeriesName('')
    },
  })

  function update<K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function submit() {
    setServerError('')
    const parsed = eventFormSchema.safeParse(values)
    if (!parsed.success) {
      setErrors(formErrors(parsed.error))
      return
    }
    setErrors({})
    save.mutate(toEventPayload(parsed.data))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={event ? 'Редактировать событие' : 'Новое событие'}
      description="Время вводится по Москве и отправляется с часовым поясом. UUID назначает сервер."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Название" error={errors.title}>
          <Input value={values.title} onChange={(event) => update('title', event.target.value)} />
        </Field>
        <Field label="Жанр" error={errors.genre_code}>
          <Select value={values.genre_code} onChange={(event) => update('genre_code', event.target.value as EventFormValues['genre_code'])}>
            {(genres.data?.data ?? []).map((genre) => (
              <option key={genre.code} value={genre.code}>
                {genre.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Артист" error={errors.artist_id}>
          <Select value={values.artist_id} onChange={(event) => update('artist_id', event.target.value)}>
            <option value="">Выберите</option>
            {(artists.data?.items ?? []).map((artist) => (
              <option key={artist.id} value={artist.id}>
                {artist.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Площадка" error={errors.venue_id}>
          <Select value={values.venue_id} onChange={(event) => update('venue_id', event.target.value)}>
            <option value="">Выберите</option>
            {(venues.data?.items ?? []).map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name} · {venue.capacity}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Серия">
          <Select value={values.series_id} onChange={(event) => update('series_id', event.target.value)}>
            <option value="">Без серии</option>
            {(series.data?.items ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Статус">
          <Select value={values.status} onChange={(event) => update('status', event.target.value as EventFormValues['status'])}>
            <option value="draft">Черновик</option>
            <option value="published">Опубликовано</option>
            <option value="cancelled">Отменено</option>
            <option value="archived">Архив</option>
          </Select>
        </Field>
        <Field label="Начало, МСК" error={errors.starts_at}>
          <Input type="datetime-local" value={values.starts_at} onChange={(event) => update('starts_at', event.target.value)} />
        </Field>
        <Field label="Окончание, МСК" error={errors.ends_at}>
          <Input type="datetime-local" value={values.ends_at} onChange={(event) => update('ends_at', event.target.value)} />
        </Field>
        <Field label="Цена, ₽" error={errors.price_rub}>
          <Input type="number" min={0} step={1} value={values.price_rub} onChange={(event) => update('price_rub', Number(event.target.value))} />
        </Field>
        <Field label="Возраст" error={errors.age_rating}>
          <Select value={String(values.age_rating)} onChange={(event) => update('age_rating', Number(event.target.value) as EventFormValues['age_rating'])}>
            {(ages.data?.data ?? [{ code: 0, name: '0+' }, { code: 6, name: '6+' }, { code: 12, name: '12+' }, { code: 16, name: '16+' }, { code: 18, name: '18+' }]).map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Квота" error={errors.ticket_quota} hint="Не выше вместимости площадки и не ниже проданных билетов.">
          <Input type="number" min={1} step={1} value={values.ticket_quota} onChange={(event) => update('ticket_quota', Number(event.target.value))} />
        </Field>
        <Field label="Метки" error={errors.tags} hint="Через запятую, до 100 штук.">
          <Input value={values.tags} onChange={(event) => update('tags', event.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Описание">
            <TextArea value={values.description} onChange={(event) => update('description', event.target.value)} />
          </Field>
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl border border-line bg-canvas/40 p-3 sm:grid-cols-2">
        <Field label="Новый артист" hint="Если нужного исполнителя ещё нет в каталоге.">
          <div className="flex gap-2">
            <Input value={artistName} onChange={(event) => setArtistName(event.target.value)} />
            <Button variant="secondary" disabled={!artistName.trim() || createArtist.isPending} onClick={() => createArtist.mutate()}>
              Создать
            </Button>
          </div>
        </Field>
        <Field label="Новая серия">
          <div className="flex gap-2">
            <Input value={seriesName} onChange={(event) => setSeriesName(event.target.value)} />
            <Button variant="secondary" disabled={!seriesName.trim() || createSeries.isPending} onClick={() => createSeries.mutate()}>
              Создать
            </Button>
          </div>
        </Field>
        {(venues.data?.items.length ?? 0) === 0 ? (
          <p className="text-sm text-muted sm:col-span-2">
            Площадок пока нет. <Link className="text-accent" to="/venues">Создайте площадку</Link>, затем вернитесь к событию.
          </p>
        ) : null}
        {createArtist.error || createSeries.error ? (
          <p className="text-sm text-bad sm:col-span-2">
            {isApiError(createArtist.error) ? createArtist.error.localized : null}
            {isApiError(createSeries.error) ? createSeries.error.localized : null}
          </p>
        ) : null}
      </div>

      {event ? <p className="mt-3 font-mono text-xs text-muted">{event.id}</p> : null}
      {serverError ? <p className="mt-3 text-sm text-bad">{serverError}</p> : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Отмена
        </Button>
        <Button onClick={submit} disabled={save.isPending}>
          {save.isPending ? 'Сохраняем' : 'Сохранить'}
        </Button>
      </div>
    </Dialog>
  )
}
