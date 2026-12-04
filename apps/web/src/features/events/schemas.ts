import { z } from 'zod'
import { moscowInputToIso } from '@/lib/format'
import { AGE_RATINGS, EVENT_STATUSES, GENRE_CODES, type AgeRating, type EventCreate } from '@/types/api'

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Укажите название').max(250, 'Не длиннее 250 символов'),
    description: z.string().max(8000),
    artist_id: z.string().uuid('Выберите артиста'),
    venue_id: z.string().uuid('Выберите площадку'),
    series_id: z.string(),
    genre_code: z.enum(GENRE_CODES, { message: 'Выберите жанр' }),
    starts_at: z.string().min(1, 'Укажите начало'),
    ends_at: z.string().min(1, 'Укажите окончание'),
    price_rub: z.coerce.number().int('Цена должна быть целым числом').min(0, 'Цена не может быть отрицательной'),
    age_rating: z.coerce
      .number()
      .refine((value): value is AgeRating => (AGE_RATINGS as readonly number[]).includes(value), 'Выберите возраст'),
    ticket_quota: z.coerce.number().int('Квота должна быть целым числом').positive('Квота должна быть положительной'),
    status: z.enum(EVENT_STATUSES),
    tags: z.string(),
  })
  .superRefine((value, context) => {
    if (!value.starts_at || !value.ends_at) return
    const start = new Date(moscowInputToIso(value.starts_at)).getTime()
    const end = new Date(moscowInputToIso(value.ends_at)).getTime()
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      context.addIssue({ code: 'custom', path: ['ends_at'], message: 'Окончание должно быть позже начала' })
    }
    const tags = splitTags(value.tags)
    if (tags.length > 100) {
      context.addIssue({ code: 'custom', path: ['tags'], message: 'Не больше 100 меток' })
    }
    if (tags.some((tag) => tag.length > 200)) {
      context.addIssue({ code: 'custom', path: ['tags'], message: 'Метка не длиннее 200 символов' })
    }
  })

export type EventFormValues = z.infer<typeof eventFormSchema>

export function splitTags(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function toEventPayload(values: EventFormValues): EventCreate {
  return {
    title: values.title.trim(),
    description: values.description.trim() ? values.description.trim() : null,
    artist_id: values.artist_id,
    venue_id: values.venue_id,
    series_id: values.series_id || null,
    genre_code: values.genre_code,
    starts_at: moscowInputToIso(values.starts_at),
    ends_at: moscowInputToIso(values.ends_at),
    price_rub: values.price_rub,
    age_rating: values.age_rating,
    ticket_quota: values.ticket_quota,
    status: values.status,
    tags: splitTags(values.tags),
  }
}

export function formErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form')
    if (!fields[key]) fields[key] = issue.message
  }
  return fields
}

const zonedDate = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Некорректная дата')
  .refine((value) => /(?:Z|[+-]\d{2}:\d{2})$/.test(value), 'Укажите часовой пояс, например +03:00 или Z')

export const importRowSchema = z
  .object({
    title: z.string().trim().min(1, 'Пустое название').max(250),
    description: z.string().optional().default(''),
    artist_id: z.string().uuid('artist_id должен быть UUID'),
    venue_id: z.string().uuid('venue_id должен быть UUID'),
    series_id: z.string().optional().default(''),
    genre_code: z.enum(GENRE_CODES, { message: 'Неизвестный genre_code' }),
    starts_at: zonedDate,
    ends_at: zonedDate,
    price_rub: z.coerce.number().int().min(0),
    age_rating: z.coerce.number().refine((value): value is AgeRating => (AGE_RATINGS as readonly number[]).includes(value), 'Возраст 0, 6, 12, 16 или 18'),
    ticket_quota: z.coerce.number().int().positive(),
    status: z.enum(EVENT_STATUSES, { message: 'Статус: draft, published, cancelled или archived' }),
    tags: z.string().optional().default(''),
  })
  .superRefine((value, context) => {
    if (value.series_id && !z.string().uuid().safeParse(value.series_id).success) {
      context.addIssue({ code: 'custom', path: ['series_id'], message: 'series_id должен быть UUID или пустым' })
    }
    if (new Date(value.ends_at).getTime() <= new Date(value.starts_at).getTime()) {
      context.addIssue({ code: 'custom', path: ['ends_at'], message: 'Окончание должно быть позже начала' })
    }
  })

export const IMPORT_HEADERS = [
  'title',
  'artist_id',
  'venue_id',
  'genre_code',
  'starts_at',
  'ends_at',
  'price_rub',
  'age_rating',
  'ticket_quota',
  'status',
  'description',
  'series_id',
  'tags',
] as const

export type ImportRow = z.infer<typeof importRowSchema>

export function importRowToEvent(row: ImportRow): EventCreate {
  return {
    title: row.title.trim(),
    description: row.description.trim() ? row.description.trim() : null,
    artist_id: row.artist_id,
    venue_id: row.venue_id,
    series_id: row.series_id || null,
    genre_code: row.genre_code,
    starts_at: new Date(row.starts_at).toISOString(),
    ends_at: new Date(row.ends_at).toISOString(),
    price_rub: row.price_rub,
    age_rating: row.age_rating,
    ticket_quota: row.ticket_quota,
    status: row.status,
    tags: splitTags(row.tags.replaceAll('|', ',')),
  }
}
