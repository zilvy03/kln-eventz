import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useDB } from '@/services/store'
import { MotionConfig } from 'motion/react'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { DevTools } from '@/components/layout/DevTools'
import { DEV_TOOLS } from '@/services/config'
import { ToastProvider } from '@/components/common/misc'
import HomePage from '@/pages/public/HomePage'
import ExplorePage from '@/pages/public/events/ExplorePage'
import EventDetailPage from '@/pages/public/events/EventDetailPage'
import CalendarPage from '@/pages/public/events/CalendarPage'
import { SocietiesPage, SocietyProfilePage } from '@/pages/public/SocietiesPages'
import AboutPage from '@/pages/public/AboutPage'
import { ShopPage, CheckoutPage } from '@/pages/public/ShopPage'
import { ActivatePage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SessionExpiredPage, UnauthorizedPage } from '@/pages/auth/AuthPages'
import { Suspense, lazy } from 'react'
import { Skeleton } from '@/components/common/ui'
const pick = <T extends Record<string, unknown>>(f: () => Promise<T>, k: keyof T) => lazy(() => f().then((m) => ({ default: m[k] as React.ComponentType<any> })))
const RegisterSocietyPage = lazy(() => import('@/pages/dashboard/admin/RegisterSocietyPage'))
const soc = () => import('@/pages/dashboard/society/SocietyPages')
const MyRequests = pick(soc, 'MyRequests'), PublishedEvents = pick(soc, 'PublishedEvents'), PublishedPostDetail = pick(soc, 'PublishedPostDetail'), PublishedPostEdit = pick(soc, 'PublishedPostEdit'), PublishedPostResponses = pick(soc, 'PublishedPostResponses'), Representatives = pick(soc, 'Representatives'), SocietyOverview = pick(soc, 'SocietyOverview'), SocietyProfile = pick(soc, 'SocietyProfile'), TrackingDetail = pick(soc, 'TrackingDetail'), TrackingIndex = pick(soc, 'TrackingIndex'), VenueAvailability = pick(soc, 'VenueAvailability')
const RequestWizard = lazy(() => import('@/pages/dashboard/society/RequestWizard'))
const MerchandiseRequest = lazy(() => import('@/pages/dashboard/society/MerchandiseRequest'))
const VenueInventoryPage = lazy(() => import('@/pages/dashboard/officer/VenueInventoryPage'))
const off = () => import('@/pages/dashboard/officer/OfficerPages')
const OfficerOverview = pick(off, 'OfficerOverview'), OfficerPending = pick(off, 'OfficerPending'), OfficerReviewed = pick(off, 'OfficerReviewed')
const dir = () => import('@/pages/dashboard/director/DirectorPages')
const DirectorList = pick(dir, 'DirectorList'), DirectorOverview = pick(dir, 'DirectorOverview'), DirectorQueue = pick(dir, 'DirectorQueue')
const adm = () => import('@/pages/dashboard/admin/AdminPages')
const AdminAudit = pick(adm, 'AdminAudit'), AdminCategories = pick(adm, 'AdminCategories'), AdminEvents = pick(adm, 'AdminEvents'), AdminOverview = pick(adm, 'AdminOverview'), AdminRepresentatives = pick(adm, 'AdminRepresentatives'), AdminSettings = pick(adm, 'AdminSettings'), AdminSocieties = pick(adm, 'AdminSocieties'), AdminUsers = pick(adm, 'AdminUsers'), AdminVenues = pick(adm, 'AdminVenues'), AdminWorkflow = pick(adm, 'AdminWorkflow')
const sh = () => import('@/pages/dashboard/shared')
const NotificationsPage = pick(sh, 'NotificationsPage'), ProfilePage = pick(sh, 'ProfilePage'), SettingsPage = pick(sh, 'SettingsPage')
const ReportsPage = pick(() => import('@/pages/dashboard/Reports'), 'ReportsPage')
const ReviewWorkspace = pick(() => import('@/components/approvals/ReviewWorkspace'), 'ReviewWorkspace')
import { EmptyState, LinkButton } from '@/components/common/ui'

function EditRequest() {
  const { id } = useParams()
  const request = useDB().requests.find((entry) => entry.id === id)
  return request?.form.merchandise ? <MerchandiseRequest key={id} request={request} /> : <RequestWizard key={id} />
}

function NotFound() {
  return <div className="container-x py-32"><EmptyState icon="" title="Page not found" body="The page you’re looking for doesn’t exist." action={<LinkButton to="/">Back home</LinkButton>} /></div>
}

export default function App() {
  const loc = useLocation()
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <Suspense fallback={<div className="container-x space-y-4 py-16"><Skeleton className="h-12 w-1/2" /><Skeleton className="h-64" /></div>}>
        <Routes location={loc}>
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="events" element={<ExplorePage />} />
            <Route path="events/:id" element={<EventDetailPage />} />
            <Route path="shop" element={<ShopPage />} />
            <Route path="checkout/:id" element={<CheckoutPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="societies" element={<SocietiesPage />} />
            <Route path="societies/:id" element={<SocietyProfilePage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route path="login" element={<LoginPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="activate" element={<ActivatePage />} />
          <Route path="unauthorized" element={<UnauthorizedPage />} />
          <Route path="session-expired" element={<SessionExpiredPage />} />

          <Route path="dashboard" element={<Navigate to="/" replace />} />
          <Route path="dashboard/society" element={<DashboardLayout role="society" />}>
            <Route index element={<SocietyOverview />} />
            <Route path="requests" element={<MyRequests />} />
            <Route path="requests/new" element={<RequestWizard />} />
            <Route path="requests/:id/edit" element={<EditRequest />} />
            <Route path="merchandise/new" element={<MerchandiseRequest />} />
            <Route path="requests/:id/tracking" element={<TrackingDetail />} />
            <Route path="tracking" element={<TrackingIndex />} />
            <Route path="venues" element={<VenueAvailability />} />
            <Route path="published" element={<PublishedEvents />} />
            <Route path="published/:id" element={<PublishedPostDetail />} />
            <Route path="published/:id/edit" element={<PublishedPostEdit />} />
            <Route path="published/:id/responses" element={<PublishedPostResponses />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<SocietyProfile />} />
            <Route path="representatives" element={<Representatives />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="dashboard/officer" element={<DashboardLayout role="officer" />}>
            <Route index element={<OfficerOverview />} />
            <Route path="pending" element={<OfficerPending />} />
            <Route path="reviewed" element={<OfficerReviewed />} />
            <Route path="history" element={<OfficerReviewed history />} />
            <Route path="venue-inventory" element={<VenueInventoryPage />} />
            <Route path="requests/:id" element={<ReviewWorkspace backTo="/dashboard/officer/pending" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="dashboard/director" element={<DashboardLayout role="director" />}>
            <Route index element={<DirectorOverview />} />
            <Route path="queue" element={<DirectorQueue />} />
            <Route path="requests" element={<DirectorList mode="all" />} />
            <Route path="requests/:id" element={<ReviewWorkspace backTo="/dashboard/director/queue" />} />
            <Route path="approved" element={<DirectorList mode="approved" />} />
            <Route path="rejected" element={<DirectorList mode="rejected" />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="dashboard/admin" element={<DashboardLayout role="admin" />}>
            <Route index element={<AdminOverview />} />
            <Route path="societies" element={<AdminSocieties />} />
            <Route path="societies/new" element={<RegisterSocietyPage />} />
            <Route path="representatives" element={<AdminRepresentatives />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="officers" element={<AdminUsers officersOnly />} />
            <Route path="workflow" element={<AdminWorkflow />} />
            <Route path="venues" element={<AdminVenues />} />
            <Route path="events" element={<AdminEvents />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="audit" element={<AdminAudit />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="account" element={<SettingsPage />} />
          </Route>
        </Routes>
        </Suspense>
        {DEV_TOOLS && <DevTools />}
      </ToastProvider>
    </MotionConfig>
  )
}
