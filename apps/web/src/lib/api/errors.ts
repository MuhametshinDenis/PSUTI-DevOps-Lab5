import type { ErrorDetails } from '@/types/api'

const ERROR_TEXT: Record<string, string> = {
  VALIDATION_ERROR: 'Проверьте введённые данные',
  IDEMPOTENCY_KEY_REQUIRED: 'Для этой операции нужен ключ идемпотентности',
  INVALID_GROUPING: 'Интервал не совпадает с группировкой',
  NOT_FOUND: 'Запись не найдена',
  RESOURCE_IN_USE: 'Нельзя удалить: есть связанные записи',
  CAPACITY_BELOW_QUOTA: 'Вместимость меньше квоты связанного события',
  QUOTA_BELOW_SALES: 'Квота меньше уже проданных билетов',
  EVENT_NOT_BOOKABLE: 'Бронирование доступно только для опубликованных событий',
  INSUFFICIENT_TICKETS: 'Недостаточно свободных билетов',
  IDEMPOTENCY_CONFLICT: 'Этот ключ уже использован с другим запросом',
  INTEGRITY_CONFLICT: 'Операция конфликтует с сохранёнными данными',
  CONCURRENT_MODIFICATION: 'Данные изменились параллельно, повторите запрос',
  INVALID_NAME: 'Некорректное название',
  INVALID_GENRE: 'Неизвестный жанр',
  INVALID_CITY: 'Город площадки может быть только «Казань»',
  INVALID_DISTRICT: 'Неизвестный район',
  INVALID_CAPACITY: 'Вместимость должна быть положительной',
  INVALID_ADDRESS: 'Адрес заполнен не полностью',
  INVALID_COORDINATES: 'Координаты нужно указывать парой',
  INVALID_TITLE: 'Некорректное название события',
  TIMEZONE_REQUIRED: 'У даты должен быть часовой пояс',
  INVALID_INTERVAL: 'Окончание должно быть позже начала',
  INVALID_PRICE: 'Цена не может быть отрицательной',
  INVALID_QUOTA: 'Квота должна быть положительной',
  INVALID_AGE_RATING: 'Неизвестная возрастная категория',
  INVALID_STATUS: 'Неизвестный статус',
  QUOTA_EXCEEDS_CAPACITY: 'Квота больше вместимости площадки',
  INVALID_QUANTITY: 'Количество билетов должно быть положительным',
  BULK_VALIDATION_FAILED: 'Пакет не прошёл проверку и не был сохранён',
  NOT_READY: 'База данных ещё не готова',
  SCHEMA_MISMATCH: 'Версия схемы базы несовместима',
  DATABASE_UNAVAILABLE: 'База данных временно недоступна',
  INTERNAL_ERROR: 'Внутренняя ошибка сервера',
  HTTP_ERROR: 'Запрос отклонён сервером',
  NETWORK_ERROR: 'Нет соединения с сервером',
}

export function errorText(code: string): string {
  return ERROR_TEXT[code] ?? 'Не удалось выполнить запрос'
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ErrorDetails

  constructor(status: number, code: string, message: string, details: ErrorDetails = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  get localized(): string {
    const base = errorText(this.code)
    if (this.code === 'INSUFFICIENT_TICKETS' && typeof this.details.available === 'number') {
      return `${base}. Доступно: ${this.details.available}`
    }
    return base
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readErrorEnvelope(payload: unknown): {
  code: string
  message: string
  details: ErrorDetails
} | null {
  if (!isRecord(payload) || !isRecord(payload.error)) return null
  const code = payload.error.code
  const message = payload.error.message
  if (typeof code !== 'string' || typeof message !== 'string') return null
  const details = isRecord(payload.error.details) ? (payload.error.details as ErrorDetails) : {}
  return { code, message, details }
}
