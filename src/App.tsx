import { signOut } from 'firebase/auth'
import { useEffect, useRef, type ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useParams } from 'react-router'
import { backend, type Backend } from './firebase'
import type { Member } from './live/useDayRecords'
import { useOnline } from './live/useOnline'
import { usePlan, type LivePlan } from './live/usePlan'
import { useToday } from './live/useToday'
import { Calendar } from './pages/Calendar'
import { ReadSwitch } from './pages/ReadButton'
import { SubjectPage, Subjects } from './pages/Subjects'
import { Today } from './pages/Today'
import { Parents } from './parents/Parents'
import { isDateText } from './plan/dates'
import { openingDay } from './plan/schedule'
import type { Plan } from './plan/types'
import { SignIn } from './SignIn'
import { useSession } from './useSession'

function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="center">
      <div className="panel">
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  )
}

export function App() {
  if (!backend) {
    return (
      <Message title="Not ready yet">
        <p>The site is missing its settings.</p>
      </Message>
    )
  }
  return <Gate backend={backend} />
}

/** Nothing past this point is shown until a listed family member signs in. */
function Gate({ backend }: { backend: Backend }) {
  const { session, retry } = useSession(backend)
  const leave = () => void signOut(backend.auth)

  switch (session.status) {
    case 'loading':
      return (
        <main className="center">
          <p role="status">One moment…</p>
        </main>
      )
    case 'signedOut':
      return (
        <main className="center">
          <SignIn auth={backend.auth} />
        </main>
      )
    case 'notMember':
      return (
        <Message title="No access">
          <p>This login is not on the family list.</p>
          <button type="button" className="button" onClick={leave}>
            Sign out
          </button>
        </Message>
      )
    case 'error':
      return (
        <Message title="Can’t connect">
          <p>Check the internet, then try again.</p>
          <button type="button" className="button" onClick={retry}>
            Try again
          </button>
          <button type="button" className="button button-quiet" onClick={leave}>
            Sign out
          </button>
        </Message>
      )
    case 'member':
      return (
        <Site
          member={{ db: backend.db, uid: session.uid, role: session.role }}
          onSignOut={leave}
        />
      )
  }
}

interface SiteProps {
  member: Member
  onSignOut: () => void
}

function Site({ member, onSignOut }: SiteProps) {
  const { db, role } = member
  const live = usePlan(db)
  const online = useOnline()

  function confirmSignOut() {
    // The iPad is meant to stay signed in, so a stray tap should not sign it out.
    const ok = role === 'parent' || window.confirm('Sign out? A grown-up must sign in again.')
    if (ok) onSignOut()
  }

  return (
    <HashRouter>
      <header className="site-header">
        {live.status === 'ready' && <p className="site-title">{live.plan.settings.siteTitle}</p>}
        <nav aria-label="Main">
          <NavLink to="/">Today</NavLink>
          <NavLink to="/calendar">Calendar</NavLink>
          <NavLink to="/subjects">Subjects</NavLink>
          {role === 'parent' && <NavLink to="/parents">Parents</NavLink>}
        </nav>
        <div className="header-side">
          <button type="button" className="button button-light" onClick={confirmSignOut}>
            Sign out
          </button>
          <ReadSwitch />
        </div>
      </header>
      <div role="status">
        {!online && (
          <p className="offline">
            No internet right now. Keep this page open. It will catch up when the internet is back.
          </p>
        )}
      </div>
      <PageFrame>
        <Routes>
          {role === 'parent' && (
            <Route path="/parents/*" element={<Parents live={live} member={member} />} />
          )}
          <Route path="*" element={<PlanPages live={live} member={member} />} />
        </Routes>
      </PageFrame>
    </HashRouter>
  )
}

/** Each new page starts at the top, for eyes and for screen readers. */
function PageFrame({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <main ref={main} tabIndex={-1} className="page">
      {children}
    </main>
  )
}

const WAITING = {
  loading: 'One moment…',
  offline: 'No internet right now. The lessons will show when it is back.',
  empty: 'The lessons are not here yet. A parent can add them.',
  damaged: 'Something in the plan needs fixing. Please ask a parent.',
  error: 'The lessons could not load. Refresh the page to try again.',
}

function PlanPages({ live, member }: { live: LivePlan; member: Member }) {
  if (live.status !== 'ready') return <p role="status">{WAITING[live.status]}</p>
  return <PlanRoutes plan={live.plan} member={member} />
}

function PlanRoutes({ plan, member }: { plan: Plan; member: Member }) {
  const today = useToday(plan.settings.timeZone)
  const shared = { plan, today, member }
  const opening = openingDay(plan, today)
  return (
    <Routes>
      <Route path="/" element={<Today key={opening} {...shared} date={opening} />} />
      <Route path="/day/:date" element={<DayPage {...shared} />} />
      <Route path="/calendar/:month?" element={<Calendar plan={plan} today={today} />} />
      <Route path="/subjects" element={<Subjects />} />
      <Route path="/subjects/:key" element={<SubjectPage {...shared} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function DayPage(props: { plan: Plan; today: string; member: Member }) {
  const { date } = useParams()
  if (!isDateText(date)) return <Navigate to="/" replace />
  return <Today key={date} {...props} date={date} />
}
