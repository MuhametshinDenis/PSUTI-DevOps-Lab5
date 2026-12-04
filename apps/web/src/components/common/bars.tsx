export function Bars({
  items,
}: {
  items: { key: string; label: string; value: number; hint?: string }[]
}) {
  const max = Math.max(1, ...items.map((item) => item.value))
  if (items.length === 0) {
    return <p className="text-sm text-muted">Нет групп для выбранного среза.</p>
  }
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <div key={item.key} className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted" title={item.label}>
            {item.label}
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-violet transition-all duration-500"
              style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }}
            />
          </div>
          <span className="tabular-nums text-ink">{item.hint ?? item.value}</span>
        </div>
      ))}
    </div>
  )
}
