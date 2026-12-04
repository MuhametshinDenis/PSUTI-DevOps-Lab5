import type { EventStatus, ReservationStatus } from '@/types/api'

const MOSCOW = 'Europe/Moscow'

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  draft: 'Черновик',
  published: 'Опубликовано',
  cancelled: 'Отменено',
  archived: 'Архив',
}

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  confirmed: 'Подтверждено',
  cancelled: 'Отменено',
}

export const WEEKDAY_LABEL: Record<string, string> = {
  '1': 'Понедельник',
  '2': 'Вторник',
  '3': 'Среда',
  '4': 'Четверг',
  '5': 'Пятница',
  '6': 'Суббота',
  '7': 'Воскресенье',
}

const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: MOSCOW,
})

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeZone: MOSCOW,
})

const numberFormat = new Intl.NumberFormat('ru-RU')

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormat.format(date)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormat.format(date)
}

export function formatMoney(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return `${numberFormat.format(Math.round(value))} ₽`
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value)
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return `${formatNumber(value, 1)}%`
}

export function moscowInputToIso(value: string): string {
  return new Date(`${value}:00+03:00`).toISOString()
}

export function isoToMoscowInput(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: MOSCOW,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')}T${pick('hour')}:${pick('minute')}`
}

export function inclusiveDateStart(date: string): string {
  return new Date(`${date}T00:00:00+03:00`).toISOString()
}

export function inclusiveDateEnd(date: string): string {
  const start = new Date(`${date}T00:00:00+03:00`)
  return new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString()
}

export function ageLabel(rating: number): string {
  return `${rating}+`
}
