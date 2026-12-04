import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select, TextArea } from '@/components/ui/field'
import { formErrors } from '@/features/events/schemas'
import { useDistricts } from '@/hooks/use-catalog'
import { api } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { DISTRICT_CODES, type DistrictCode, type VenueOut, type VenueWrite } from '@/types/api'

const schema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(200),
    district_code: z.enum(DISTRICT_CODES, { message: 'Выберите район' }),
    street: z.string().trim().min(1, 'Укажите улицу').max(500),
    house: z.string().trim().min(1, 'Укажите дом').max(100),
    formatted_address: z.string().trim().min(1, 'Укажите адрес').max(1000),
    latitude: z.string(),
    longitude: z.string(),
    capacity: z.coerce.number().int().positive('Вместимость должна быть положительной'),
    description: z.string(),
  })
  .superRefine((value, context) => {
    const hasLat = value.latitude.trim() !== ''
    const hasLon = value.longitude.trim() !== ''
    if (hasLat !== hasLon) {
      context.addIssue({ code: 'custom', path: ['latitude'], message: 'Широту и долготу нужно указать вместе или оставить пустыми' })
    }
    if (hasLat) {
      const latitude = Number(value.latitude)
      const longitude = Number(value.longitude)
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        context.addIssue({ code: 'custom', path: ['latitude'], message: 'Широта от -90 до 90' })
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        context.addIssue({ code: 'custom', path: ['longitude'], message: 'Долгота от -180 до 180' })
      }
    }
  })

type VenueFormValues = z.infer<typeof schema>

function fromVenue(venue?: VenueOut): VenueFormValues {
  return {
    name: venue?.name ?? '',
    district_code: venue?.district_code ?? 'VAH',
    street: venue?.street ?? '',
    house: venue?.house ?? '',
    formatted_address: venue?.formatted_address ?? '',
    latitude: venue?.latitude == null ? '' : String(venue.latitude),
    longitude: venue?.longitude == null ? '' : String(venue.longitude),
    capacity: venue?.capacity ?? 100,
    description: venue?.description ?? '',
  }
}

function toPayload(values: VenueFormValues): VenueWrite {
  const latitude = values.latitude.trim() === '' ? null : Number(values.latitude)
  const longitude = values.longitude.trim() === '' ? null : Number(values.longitude)
  return {
    name: values.name.trim(),
    city: 'Казань',
    district_code: values.district_code,
    street: values.street.trim(),
    house: values.house.trim(),
    formatted_address: values.formatted_address.trim(),
    latitude,
    longitude,
    capacity: values.capacity,
    description: values.description.trim() ? values.description.trim() : null,
  }
}

export function VenueFormDialog({
  open,
  onOpenChange,
  venue,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  venue?: VenueOut
}) {
  const queryClient = useQueryClient()
  const districts = useDistricts()
  const [values, setValues] = useState(fromVenue(venue))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')

  const save = useMutation({
    mutationFn: (payload: VenueWrite) => (venue ? api.updateVenue(venue.id, payload) : api.createVenue(payload)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['venues'] })
      await queryClient.invalidateQueries({ queryKey: ['summary'] })
      onOpenChange(false)
    },
    onError: (error) => setServerError(isApiError(error) ? error.localized : 'Не удалось сохранить площадку'),
  })

  function submit() {
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setErrors(formErrors(parsed.error))
      return
    }
    setErrors({})
    save.mutate(toPayload(parsed.data))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={venue ? 'Редактировать площадку' : 'Новая площадка'}
      description="Адрес и координаты задаются отдельно: сервер не геокодирует текст и не строит маршруты."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Название" error={errors.name}>
          <Input value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
        </Field>
        <Field label="Район" error={errors.district_code}>
          <Select
            value={values.district_code}
            onChange={(event) => setValues({ ...values, district_code: event.target.value as DistrictCode })}
          >
            {(districts.data?.data ?? []).map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Улица" error={errors.street}>
          <Input value={values.street} onChange={(event) => setValues({ ...values, street: event.target.value })} />
        </Field>
        <Field label="Дом" error={errors.house}>
          <Input value={values.house} onChange={(event) => setValues({ ...values, house: event.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Адрес для показа" error={errors.formatted_address}>
            <Input value={values.formatted_address} onChange={(event) => setValues({ ...values, formatted_address: event.target.value })} />
          </Field>
        </div>
        <Field label="Широта" error={errors.latitude} hint="WGS84, необязательно.">
          <Input value={values.latitude} onChange={(event) => setValues({ ...values, latitude: event.target.value })} />
        </Field>
        <Field label="Долгота" error={errors.longitude}>
          <Input value={values.longitude} onChange={(event) => setValues({ ...values, longitude: event.target.value })} />
        </Field>
        <Field label="Вместимость" error={errors.capacity}>
          <Input type="number" min={1} step={1} value={values.capacity} onChange={(event) => setValues({ ...values, capacity: Number(event.target.value) })} />
        </Field>
        <Field label="Город">
          <Input value="Казань" disabled />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Описание">
            <TextArea value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} />
          </Field>
        </div>
      </div>
      {serverError ? <p className="mt-3 text-sm text-bad">{serverError}</p> : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>Отмена</Button>
        <Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Сохраняем' : 'Сохранить'}</Button>
      </div>
    </Dialog>
  )
}
