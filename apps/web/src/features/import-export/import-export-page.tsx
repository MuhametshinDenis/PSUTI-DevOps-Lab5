import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Panel } from '@/components/common/panel'
import { Button } from '@/components/ui/button'
import { IMPORT_HEADERS, importRowSchema, importRowToEvent } from '@/features/events/schemas'
import { api, fetchAllPages } from '@/lib/api/client'
import { isApiError } from '@/lib/api/errors'
import { downloadText, parseCsv, toCsv } from '@/lib/csv'
import type { BulkError, EventCreate } from '@/types/api'

const BATCH = 200

interface ReadyRow {
  line: number
  event: EventCreate
  title: string
}

interface RowIssue {
  line: number
  message: string
}

interface BatchReport {
  index: number
  size: number
  state: 'committed' | 'rejected'
  detail: string
}

function issuesOf(error: unknown): string {
  if (!isApiError(error)) return 'Пакет не отправлен'
  const nested = error.details.errors
  if (!Array.isArray(nested) || nested.length === 0) return error.localized
  return nested
    .map((item) => {
      const entry = item as BulkError
      const index = typeof entry.operation_index === 'number' ? entry.operation_index + 1 : '?'
      return `#${index}: ${entry.message || error.localized}`
    })
    .join('; ')
}

export function ImportExportPage() {
  const queryClient = useQueryClient()
  const [rows, setRows] = useState<ReadyRow[]>([])
  const [issues, setIssues] = useState<RowIssue[]>([])
  const [fileName, setFileName] = useState('')
  const [reports, setReports] = useState<BatchReport[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')

  function onFile(file: File | undefined) {
    setReports([])
    setProgress('')
    if (!file) return
    setFileName(file.name)
    void file.text().then((text) => {
      const table = parseCsv(text)
      const header = table[0]?.map((cell) => cell.trim()) ?? []
      const missing = ['title', 'artist_id', 'venue_id', 'genre_code', 'starts_at', 'ends_at', 'price_rub', 'age_rating', 'ticket_quota', 'status'].filter(
        (column) => !header.includes(column),
      )
      if (missing.length > 0) {
        setRows([])
        setIssues([{ line: 1, message: `В файле нет колонок: ${missing.join(', ')}` }])
        return
      }
      const ready: ReadyRow[] = []
      const problems: RowIssue[] = []
      table.slice(1).forEach((cells, index) => {
        const record: Record<string, string> = {}
        header.forEach((column, columnIndex) => {
          record[column] = cells[columnIndex] ?? ''
        })
        const parsed = importRowSchema.safeParse(record)
        if (!parsed.success) {
          problems.push({ line: index + 2, message: parsed.error.issues.map((issue) => issue.message).join('; ') })
          return
        }
        ready.push({ line: index + 2, event: importRowToEvent(parsed.data), title: parsed.data.title })
      })
      setRows(ready)
      setIssues(problems)
    })
  }

  async function runImport() {
    if (rows.length === 0 || issues.length > 0) return
    setRunning(true)
    setReports([])
    const nextReports: BatchReport[] = []
    const batches = Math.ceil(rows.length / BATCH)
    for (let index = 0; index < batches; index += 1) {
      const slice = rows.slice(index * BATCH, (index + 1) * BATCH)
      setProgress(`Пакет ${index + 1} из ${batches}`)
      const operations = slice.map((row) => ({ op: 'create' as const, fields: row.event }))
      try {
        const preview = await api.bulkEvents({ dry_run: true, operations })
        if (preview.errors.length > 0) {
          nextReports.push({
            index: index + 1,
            size: slice.length,
            state: 'rejected',
            detail: preview.errors.map((error) => `#${error.operation_index + 1}: ${error.message}`).join('; '),
          })
          continue
        }
        await api.bulkEvents({ dry_run: false, operations }, crypto.randomUUID())
        nextReports.push({ index: index + 1, size: slice.length, state: 'committed', detail: 'Сохранено' })
      } catch (error) {
        nextReports.push({ index: index + 1, size: slice.length, state: 'rejected', detail: issuesOf(error) })
      }
      setReports([...nextReports])
    }
    await queryClient.invalidateQueries({ queryKey: ['events'] })
    await queryClient.invalidateQueries({ queryKey: ['summary'] })
    await queryClient.invalidateQueries({ queryKey: ['analytics'] })
    setProgress('Готово')
    setRunning(false)
  }

  async function exportEvents() {
    const { items, truncated } = await fetchAllPages((page) => api.events({ page, page_size: 100, sort: 'starts_at', include: 'venue,artist' }), 15)
    downloadText(
      'events.csv',
      toCsv(
        ['id', 'title', 'status', 'starts_at', 'venue', 'price_rub', 'sold_tickets'],
        items.map((event) => [event.id, event.title, event.status, event.starts_at, event.venue?.name ?? '', String(event.price_rub), String(event.sold_tickets)]),
      ),
    )
    if (truncated) setProgress('Экспорт событий обрезан 1500 записями')
  }

  async function exportVenues() {
    const { items } = await fetchAllPages((page) => api.venues({ page, page_size: 100, sort: 'name' }), 8)
    downloadText(
      'venues.csv',
      toCsv(
        ['id', 'name', 'formatted_address', 'latitude', 'longitude', 'capacity'],
        items.map((venue) => [venue.id, venue.name, venue.formatted_address, String(venue.latitude ?? ''), String(venue.longitude ?? ''), String(venue.capacity)]),
      ),
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <Panel title="Импорт CSV">
        <p className="text-sm text-muted">
          Файл проверяется до отправки. Сервер принимает не больше 200 операций за раз, поэтому строки режутся на пакеты. Откат действует только внутри пакета: уже сохранённые пакеты остаются.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => downloadText('events-template.csv', toCsv([...IMPORT_HEADERS], []))}
          >
            Скачать шаблон
          </Button>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-line bg-surface-2 px-3.5 text-sm">
            Выбрать CSV
            <input className="sr-only" type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} />
          </label>
        </div>
        {fileName ? <p className="mt-3 text-sm">{fileName}: готово {rows.length}, ошибок {issues.length}</p> : null}
        {issues.length > 0 ? (
          <ul className="mt-3 max-h-48 space-y-1 overflow-auto text-sm text-bad">
            {issues.slice(0, 30).map((issue) => (
              <li key={`${issue.line}-${issue.message}`}>Строка {issue.line}: {issue.message}</li>
            ))}
          </ul>
        ) : null}
        {rows.length > 0 && issues.length === 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="text-xs text-muted">
                <tr><th className="py-2">Строка</th><th>Название</th><th>Статус</th><th>Начало</th></tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((row) => (
                  <tr key={row.line} className="border-t border-line">
                    <td className="py-2">{row.line}</td>
                    <td>{row.title}</td>
                    <td>{row.event.status}</td>
                    <td>{row.event.starts_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 8 ? <p className="mt-2 text-xs text-muted">Показаны первые 8 из {rows.length}.</p> : null}
          </div>
        ) : null}
        <div className="mt-4 flex items-center gap-3">
          <Button disabled={running || rows.length === 0 || issues.length > 0} onClick={() => void runImport()}>
            {running ? 'Импорт…' : 'Импортировать'}
          </Button>
          {progress ? <span className="text-sm text-muted">{progress}</span> : null}
        </div>
        {reports.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {reports.map((report) => (
              <li key={report.index} className={report.state === 'committed' ? 'text-good' : 'text-bad'}>
                Пакет {report.index} ({report.size}): {report.detail}
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
      <Panel title="Экспорт">
        <p className="mb-4 text-sm text-muted">CSV собирается в браузере из ответов API. Отдельного метода выгрузки на сервере нет.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void exportEvents()}>События</Button>
          <Button variant="secondary" onClick={() => void exportVenues()}>Площадки</Button>
        </div>
      </Panel>
    </div>
  )
}
