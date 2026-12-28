import { t } from './lib/i18n'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Games } from './pages/Games'
import { CouponsPage } from './pages/CouponsPage'
import { MorePage } from './pages/MorePage'
import { StartWithGame } from './pages/StartWithGame'
import { TonightPage } from './pages/TonightPage'
import { FindPage } from './pages/FindPage'
import { MatchPage } from './pages/MatchPage'
import { NotFound } from './pages/NotFound'
import { SearchPage } from './pages/SearchPage'
import { Teams } from './pages/Teams'
import { PrefsProvider } from './state/prefs'
import { SessionProvider } from './state/session'
import { AfterPage } from './pages/AfterPage'
import { AskPage } from './pages/AskPage'
import { CrewPage } from './pages/CrewPage'
import { AuthPage } from './pages/AuthPage'
import { MePage } from './pages/MePage'
import { PartyPage } from './pages/PartyPage'
import { CouponPage } from './pages/CouponPage'
import { PartnersPage } from './pages/PartnersPage'
import { TicketPage } from './pages/TicketPage'

// The map (Leaflet) only loads when someone opens a map or venue page.
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const FanMapPage = lazy(() => import('./pages/FanMapPage').then((m) => ({ default: m.FanMapPage })))
const VenuePage = lazy(() => import('./pages/VenuePage').then((m) => ({ default: m.VenuePage })))
const OwnerPage = lazy(() => import('./pages/OwnerPage').then((m) => ({ default: m.OwnerPage })))
const RoarPage = lazy(() => import('./pages/RoarPage').then((m) => ({ default: m.RoarPage })))
const TeamPage = lazy(() => import('./pages/TeamPage').then((m) => ({ default: m.TeamPage })))
const CheckinPage = lazy(() => import('./pages/CheckinPage').then((m) => ({ default: m.CheckinPage })))
const Loading = () => <div className="page-loading" aria-label={t`Loading`} />

export default function App() {
  return (
    <PrefsProvider>
      <SessionProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
        <Routes>
          <Route path="roar/:id?" element={<Suspense fallback={<Loading />}><RoarPage /></Suspense>} />
          <Route element={<Layout />}>
            <Route index element={<FindPage />} />
            <Route path="more" element={<MorePage />} />
            <Route path="explore" element={<Navigate to="/more" replace />} />
            <Route path="tonight" element={<TonightPage />} />
            <Route path="coupons" element={<CouponsPage />} />
            <Route path="guess" element={<StartWithGame key="guess" what="guess" />} />
            <Route path="invite" element={<StartWithGame key="invite" what="invite" />} />
            <Route path="games" element={<Games />} />
            <Route path="match/:id" element={<MatchPage />} />
            <Route path="teams" element={<Teams />} />
            <Route path="map" element={<Suspense fallback={<Loading />}><MapPage /></Suspense>} />
            <Route path="fans" element={<Suspense fallback={<Loading />}><FanMapPage /></Suspense>} />
            <Route path="coupon/:code" element={<CouponPage />} />
            <Route path="venue/:id" element={<Suspense fallback={<Loading />}><VenuePage /></Suspense>} />
            <Route path="ask" element={<AskPage />} />
            <Route path="crew" element={<CrewPage />} />
            <Route path="team" element={<Suspense fallback={<Loading />}><TeamPage /></Suspense>} />
            <Route path="after/:venueId/:matchId" element={<AfterPage />} />
            <Route path="partners" element={<PartnersPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="signin" element={<AuthPage key="signin" mode="signin" />} />
            <Route path="join" element={<AuthPage key="join" mode="join" />} />
            <Route path="me" element={<MePage />} />
            <Route path="ticket/:code" element={<TicketPage />} />
            <Route path="party/:slug" element={<PartyPage />} />
            <Route path="owner" element={<Suspense fallback={<Loading />}><OwnerPage /></Suspense>} />
            <Route path="checkin/:code" element={<Suspense fallback={<Loading />}><CheckinPage /></Suspense>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </SessionProvider>
    </PrefsProvider>
  )
}
