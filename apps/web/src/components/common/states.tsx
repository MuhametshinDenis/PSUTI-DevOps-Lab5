import { AlertTriangle, Inbox, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { isApiError } from '@/lib/api/errors'

export function LoadingBlock({ label = 'Загружаем данные' }: { label?: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-muted">
      <LoaderCircle className="size-4 animate-spin text-accent" />
      {label}
    </div>
  )
}

export function ErrorBlock({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = isApiError(error) ? error.localized : 'Не удалось получить данные'
  const offline = isApiError(error) && (error.status === 0 || error.status === 503)
  return (
    <div className="rounded-2xl border border-bad/30 bg-bad/10 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 text-bad" />
        <div>
          <p className="font-medium">{offline ? 'Backend недоступен' : 'Ошибка запроса'}</p>
          <p className="mt-1 text-sm text-muted">{message}</p>
          {onRetry ? (
            <Button className="mt-4" variant="secondary" onClick={onRetry}>
              Повторить
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function EmptyBlock({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <Inbox className="mx-auto size-6 text-muted" />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{text}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function QueryView({
  isLoading,
  error,
  isEmpty,
  emptyTitle,
  emptyText,
  onRetry,
  emptyAction,
  children,
}: {
  isLoading: boolean
  error: unknown
  isEmpty?: boolean
  emptyTitle: string
  emptyText: string
  onRetry?: () => void
  emptyAction?: ReactNode
  children: ReactNode
}) {
  if (isLoading) return <LoadingBlock />
  if (error) return <ErrorBlock error={error} onRetry={onRetry} />
  if (isEmpty) return <EmptyBlock title={emptyTitle} text={emptyText} action={emptyAction} />
  return children
}
