import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/shell'
import { AnalyticsPage } from '@/features/analytics/analytics-page'
import { BookingsPage } from '@/features/bookings/bookings-page'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { EventDetailPage } from '@/features/events/event-detail-page'
import { EventsPage } from '@/features/events/events-page'
import { ImportExportPage } from '@/features/import-export/import-export-page'
import { VenueDetailPage } from '@/features/venues/venue-detail-page'
import { VenuesPage } from '@/features/venues/venues-page'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/venues" element={<VenuesPage />} />
            <Route path="/venues/:id" element={<VenueDetailPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/import" element={<ImportExportPage />} />
            <Route path="*" element={<p className="text-sm text-muted">Такого раздела нет.</p>} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
