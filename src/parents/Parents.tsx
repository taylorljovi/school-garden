import { Link, Navigate, Route, Routes } from 'react-router'
import type { Member } from '../live/useDayRecords'
import type { LivePlan } from '../live/usePlan'
import { useToday } from '../live/useToday'
import { openingDay } from '../plan/schedule'
import type { Plan } from '../plan/types'
import { BackupButton, RemovePlan } from './Backup'
import { EditDay } from './EditDay'
import {
  EditBurgerTable,
  EditDates,
  EditLinks,
  EditSchedule,
  EditSettings,
  EditWeeks,
} from './EditPlan'
import { Hours } from './Hours'
import { ImportPlan } from './ImportPlan'
import { Records } from './Records'

const MENU = [
  { to: 'day', name: 'Lessons for a day', about: 'Add, change, move or hide a lesson' },
  { to: 'weeks', name: 'Weekly topics', about: 'What each subject covers each week' },
  { to: 'schedule', name: 'Daily schedule', about: 'The lessons that repeat' },
  { to: 'dates', name: 'Trips and days off', about: 'Add, change or delete dates' },
  { to: 'links', name: 'Links', about: 'Helpful websites' },
  { to: 'burgers', name: 'Burger Lab table', about: 'Fill in what you found' },
  { to: 'hours', name: 'Hours log', about: 'Log time, see totals, print or download' },
  { to: 'records', name: 'Look up records', about: 'Lessons, hours, notes and trips' },
  { to: 'settings', name: 'School settings', about: 'School dates and hours goals' },
  { to: 'plan', name: 'Import, backup, remove', about: 'Work with the whole plan' },
]

export function Parents({ live, member }: { live: LivePlan; member: Member }) {
  return (
    <Routes>
      <Route index element={<Menu ready={live.status === 'ready'} />} />
      <Route path="plan" element={<WholePlan member={member} />} />
      <Route
        path="*"
        element={
          live.status === 'ready' ? (
            <Tools plan={live.plan} member={member} />
          ) : live.status === 'loading' ? (
            <p role="status">One moment…</p>
          ) : (
            <Navigate to="/parents" replace />
          )
        }
      />
    </Routes>
  )
}

function Menu({ ready }: { ready: boolean }) {
  return (
    <>
      <h1>Parents</h1>
      {!ready && <p>Most tools appear once a plan is saved and loaded.</p>}
      <ul className="menu">
        {MENU.filter((item) => ready || item.to === 'plan').map((item) => (
          <li key={item.to}>
            <Link to={`/parents/${item.to}`}>
              <strong>{item.name}</strong>
              <span>{item.about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function Back() {
  return (
    <p className="no-print">
      <Link className="button button-quiet" to="/parents">
        <span aria-hidden="true">←</span> Parents
      </Link>
    </p>
  )
}

function WholePlan({ member }: { member: Member }) {
  return (
    <>
      <Back />
      <h1>The whole plan</h1>
      <section className="card">
        <h2>Backup</h2>
        <p>Saves everything in one file: the plan, done marks, notes and hours. Keep it private.</p>
        <BackupButton db={member.db} />
      </section>
      <ImportPlan db={member.db} />
      <RemovePlan db={member.db} />
    </>
  )
}

function Tools({ plan, member }: { plan: Plan; member: Member }) {
  const today = useToday(plan.settings.timeZone)
  const opening = openingDay(plan, today)
  const shared = { db: member.db, plan }
  return (
    <>
      <Back />
      <Routes>
        <Route path="day/:date?" element={<EditDay {...shared} opening={opening} />} />
        <Route path="weeks" element={<EditWeeks {...shared} today={today} />} />
        <Route path="schedule" element={<EditSchedule {...shared} />} />
        <Route path="dates" element={<EditDates {...shared} />} />
        <Route path="links" element={<EditLinks {...shared} />} />
        <Route path="burgers" element={<EditBurgerTable {...shared} />} />
        <Route path="settings" element={<EditSettings {...shared} />} />
        <Route path="hours" element={<Hours plan={plan} member={member} today={today} />} />
        <Route path="records" element={<Records {...shared} today={today} />} />
        <Route path="*" element={<Navigate to="/parents" replace />} />
      </Routes>
    </>
  )
}
