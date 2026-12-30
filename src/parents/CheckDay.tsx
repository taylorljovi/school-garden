import type { Firestore } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { isDateText, longDate, todayIn } from '../plan/dates'
import { nextSchoolDay, openingDay, planForDay } from '../plan/schedule'
import { readSavedPlan } from '../plan/store'
import type { Plan } from '../plan/types'
import { checkPlan } from '../plan/validate'

type State =
  | { status: 'loading' | 'empty' | 'error' }
  | { status: 'damaged'; problems: string[] }
  | { status: 'ready'; plan: Plan }

/** Shows what the saved plan holds for any date. */
export function CheckDay({ db }: { db: Firestore }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [date, setDate] = useState('')

  useEffect(() => {
    let current = true
    readSavedPlan(db).then(
      (raw) => {
        if (!current) return
        if (!raw) return setState({ status: 'empty' })
        const { plan, problems } = checkPlan(raw)
        if (!plan) return setState({ status: 'damaged', problems })
        setState({ status: 'ready', plan })
        setDate(openingDay(plan, todayIn(plan.settings.timeZone)))
      },
      () => current && setState({ status: 'error' }),
    )
    return () => {
      current = false
    }
  }, [db])

  return (
    <section className="card" aria-labelledby="check-title">
      <h2 id="check-title">Check a day</h2>
      {state.status === 'loading' && <p>Loading the saved plan…</p>}
      {state.status === 'empty' && <p>No plan is saved yet. Import one first.</p>}
      {state.status === 'error' && (
        <p className="form-error">Could not load the plan. Check the internet, then refresh.</p>
      )}
      {state.status === 'damaged' && (
        <>
          <p className="form-error">The saved plan has a problem:</p>
          <ul className="scroll-list">
            {state.problems.map((problem, index) => (
              <li key={index}>{problem}</li>
            ))}
          </ul>
        </>
      )}
      {state.status === 'ready' && (
        <>
          <label className="field">
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div aria-live="polite" className="stack">
            {isDateText(date) && <Day plan={state.plan} date={date} />}
          </div>
        </>
      )}
    </section>
  )
}

function Day({ plan, date }: { plan: Plan; date: string }) {
  const day = planForDay(plan, date)
  const minutes = day.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)
  const next = nextSchoolDay(plan, date)

  return (
    <>
      <h3>{longDate(date)}</h3>
      {!day.isSchoolDay && (
        <p>
          No school{day.dayOff?.reason ? `: ${day.dayOff.reason}` : ''}.
          {next && ` Next school day: ${longDate(next)}.`}
        </p>
      )}
      {day.events.map((event) => (
        <p key={event.id}>
          <strong>{event.title}</strong>
          {event.replacesRegularLessons ? ' (in place of regular lessons)' : ''}
        </p>
      ))}
      {day.lessons.length > 0 && (
        <>
          <p>
            {day.lessons.length} lessons, {minutes} minutes
          </p>
          <ol>
            {day.lessons.map((lesson) => (
              <li key={lesson.id}>
                {lesson.subject}: {lesson.title} ({lesson.minutes} min)
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}
