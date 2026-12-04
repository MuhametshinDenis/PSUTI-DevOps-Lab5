import type { EventOut, ReservationAnalyticsGroup } from '@/types/api'

export interface DuplicateGroup {
  key: string
  title: string
  events: EventOut[]
}

export interface ScheduleConflict {
  venueId: string
  venueName: string
  left: EventOut
  right: EventOut
}

export interface EventRating {
  event: EventOut
  score: number
}

export interface Recommendation {
  event: EventOut
  reason: string
}

export interface ForecastPoint {
  label: string
  value: number
  projected: boolean
}

function normalizeTitle(title: string): string {
  return title
    .toLocaleLowerCase('ru')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function occupiesSchedule(event: EventOut): boolean {
  return event.status === 'published' || event.status === 'draft'
}

export function rateEvents(events: EventOut[]): EventRating[] {
  const published = events.filter((event) => event.status === 'published')
  const maxSold = Math.max(1, ...published.map((event) => event.sold_tickets))
  return published
    .map((event) => ({
      event,
      score: (event.sold_tickets / maxSold) * 70 + Math.min(event.occupancy_percent, 100) * 0.3,
    }))
    .sort((left, right) => right.score - left.score || right.event.sold_tickets - left.event.sold_tickets)
}

export function findDuplicates(events: EventOut[]): DuplicateGroup[] {
  const groups = new Map<string, EventOut[]>()
  for (const event of events) {
    const key = normalizeTitle(event.title)
    if (!key) continue
    const bucket = groups.get(key) ?? []
    bucket.push(event)
    groups.set(key, bucket)
  }
  return [...groups.entries()]
    .filter(([, bucket]) => bucket.length > 1)
    .map(([key, bucket]) => ({
      key,
      title: bucket[0]?.title ?? key,
      events: bucket.sort((left, right) => left.starts_at.localeCompare(right.starts_at)),
    }))
}

export function findConflicts(events: EventOut[]): ScheduleConflict[] {
  const byVenue = new Map<string, EventOut[]>()
  for (const event of events) {
    if (!occupiesSchedule(event)) continue
    const bucket = byVenue.get(event.venue_id) ?? []
    bucket.push(event)
    byVenue.set(event.venue_id, bucket)
  }

  const conflicts: ScheduleConflict[] = []
  for (const [venueId, bucket] of byVenue) {
    const sorted = [...bucket].sort((left, right) => left.starts_at.localeCompare(right.starts_at))
    for (let index = 0; index < sorted.length; index += 1) {
      const left = sorted[index]
      if (!left) continue
      const leftEnd = new Date(left.ends_at).getTime()
      for (let next = index + 1; next < sorted.length; next += 1) {
        const right = sorted[next]
        if (!right) continue
        const rightStart = new Date(right.starts_at).getTime()
        if (rightStart >= leftEnd) break
        conflicts.push({
          venueId,
          venueName: left.venue?.name ?? right.venue?.name ?? venueId,
          left,
          right,
        })
      }
    }
  }
  return conflicts
}

export function recommendEvents(events: EventOut[], referenceTime: string): Recommendation[] {
  const now = new Date(referenceTime).getTime()
  const rated = rateEvents(events).slice(0, 8)
  const genreWeight = new Map<string, number>()
  rated.forEach((item, index) => {
    genreWeight.set(item.event.genre_code, (genreWeight.get(item.event.genre_code) ?? 0) + (8 - index))
  })

  return events
    .filter((event) => {
      return (
        event.status === 'published' &&
        new Date(event.starts_at).getTime() >= now &&
        event.available_tickets > 0
      )
    })
    .map((event) => {
      const hoursUntil = (new Date(event.starts_at).getTime() - now) / 36e5
      const soon = hoursUntil <= 24 * 14 ? 2 : hoursUntil <= 24 * 45 ? 1 : 0
      const genre = genreWeight.get(event.genre_code) ?? 0
      const seats = Math.min(event.available_tickets, 20) / 20
      return {
        event,
        score: genre + soon + seats,
        reason:
          genre > 0
            ? 'Жанр близок к самым заполненным событиям, билеты ещё есть'
            : 'Есть свободные билеты после учебной точки отсчёта',
      }
    })
    .sort((left, right) => right.score - left.score || left.event.starts_at.localeCompare(right.event.starts_at))
    .slice(0, 6)
    .map(({ event, reason }) => ({ event, reason }))
}

export function forecastReservations(
  groups: ReservationAnalyticsGroup[],
  referenceTime: string,
): { points: ForecastPoint[]; note: string } {
  const reference = new Date(referenceTime).getTime()
  const historical = groups
    .filter((group) => {
      const start = new Date(`${group.group_key}T00:00:00+03:00`).getTime()
      return !Number.isNaN(start) && start <= reference
    })
    .sort((left, right) => left.group_key.localeCompare(right.group_key))

  const points: ForecastPoint[] = historical.map((group) => ({
    label: group.group_label || group.group_key,
    value: group.sold_tickets ?? 0,
    projected: false,
  }))

  if (historical.length < 2) {
    return {
      points,
      note: 'Для прогноза нужно минимум два месячных периода не позже reference_time. Сервер не строит прогноз сам.',
    }
  }

  const count = historical.length
  let sumX = 0
  let sumY = 0
  let sumXY = 0
  let sumXX = 0
  historical.forEach((group, index) => {
    const value = group.sold_tickets ?? 0
    sumX += index
    sumY += value
    sumXY += index * value
    sumXX += index * index
  })
  const denominator = count * sumXX - sumX * sumX
  const slope = denominator === 0 ? 0 : (count * sumXY - sumX * sumY) / denominator
  const intercept = (sumY - slope * sumX) / count
  const next = Math.max(0, Math.round(intercept + slope * count))
  const lastKey = historical[count - 1]?.group_key ?? ''
  const lastDate = new Date(`${lastKey}T00:00:00+03:00`)
  const projectedDate = new Date(lastDate.getTime())
  projectedDate.setUTCMonth(projectedDate.getUTCMonth() + 1)
  const projectedLabel = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Moscow',
  }).format(projectedDate)

  points.push({ label: projectedLabel, value: next, projected: true })
  return {
    points,
    note: 'Линейный прогноз следующего месяца по проданным билетам. В расчёт входят только месяцы, начавшиеся не позже reference_time.',
  }
}
