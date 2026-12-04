import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  CalendarDays,
  Download,
  LayoutDashboard,
  MapPin,
  Menu,
  Ticket,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { Dialog } from '@/components/ui/dialog'
import { api } from '@/lib/api/client'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/events', label: 'События', icon: CalendarDays, end: false },
  { to: '/venues', label: 'Площадки', icon: MapPin, end: false },
  { to: '/bookings', label: 'Бронирования', icon: Ticket, end: false },
  { to: '/analytics', label: 'Аналитика', icon: BarChart3, end: false },
  { to: '/import', label: 'Импорт и экспорт', icon: Download, end: false },
]

function titleFor(pathname: string): string {
  if (pathname.startsWith('/events/')) return 'Событие'
  if (pathname.startsWith('/events')) return 'События'
  if (pathname.startsWith('/venues/')) return 'Площадка'
  if (pathname.startsWith('/venues')) return 'Площадки'
  if (pathname.startsWith('/bookings')) return 'Бронирования'
  if (pathname.startsWith('/analytics')) return 'Аналитика'
  if (pathname.startsWith('/import')) return 'Импорт и экспорт'
  return 'Обзор'
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-white/5 hover:text-ink',
              isActive && 'bg-accent/12 text-ink shadow-[inset_0_0_0_1px_rgba(124,147,255,0.35)]',
            )
          }
        >
          <item.icon className="size-4" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function HealthPill() {
  const health = useQuery({
    queryKey: ['health', 'ready'],
    queryFn: api.healthReady,
    refetchInterval: 15000,
    retry: false,
  })
  const meta = useQuery({
    queryKey: ['meta'],
    queryFn: api.meta,
    staleTime: 60_000,
    retry: 1,
  })
  const ready = health.data?.status === 'ready'
  return (
    <div className="flex items-center gap-3">
      {meta.data ? (
        <span className="hidden text-xs text-muted sm:inline">
          Точка отсчёта {formatDateTime(meta.data.reference_time)}
        </span>
      ) : null}
      <span
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs',
          ready ? 'border-good/30 bg-good/10 text-good' : 'border-bad/30 bg-bad/10 text-bad',
        )}
      >
        <span className={cn('size-1.5 rounded-full', ready ? 'bg-good' : 'bg-bad')} />
        {health.isLoading ? 'Проверка API' : ready ? 'API готов' : 'API недоступен'}
      </span>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface/75 px-4 py-5 backdrop-blur lg:flex">
        <div className="mb-8 px-2">
          <p className="text-xs tracking-[0.18em] text-accent uppercase">Kazan</p>
          <p className="mt-1 text-lg font-semibold">Афиша событий</p>
        </div>
        <NavItems />
        <p className="mt-auto px-2 text-xs leading-5 text-muted">
          Каталог читает только API `/api/v1`. Адрес и координаты площадок не связаны геокодером.
        </p>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-canvas/80 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-xl border border-line p-2 text-muted lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Открыть меню"
            >
              <Menu className="size-4" />
            </button>
            <h1 className="text-base font-semibold">{titleFor(location.pathname)}</h1>
          </div>
          <HealthPill />
        </header>
        <main className="px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
      <Dialog open={open} onOpenChange={setOpen} title="Навигация" className="lg:hidden">
        <NavItems onNavigate={() => setOpen(false)} />
      </Dialog>
    </div>
  )
}
