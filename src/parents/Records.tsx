import {
  collection,
  documentId,
  getDocsFromServer,
  query,
  where,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { addDays, dayName, isDateText, shortDate, weekdayOf } from '../plan/dates'
import { hoursText, totalMinutes } from '../plan/hours'
import { planForDay } from '../plan/schedule'
import type { DateText, DoneMark, HoursEntry, Plan } from '../plan/types'
import { subjectNames } from './forms'
import { HoursTable } from './Hours'

interface Found {
  marks: DoneMark[]
  hours: HoursEntry[]
  notes: { date: DateText; text: string }[]
}

async function lookUp(db: Firestore, from: DateText, to: DateText): Promise<Found> {
  const between = (list: string, field: Parameters<typeof where>[0]) =>
    getDocsFromServer(query(collection(db, list), where(field, '>=', from), where(field, '<=', to)))
  const [marks, hours, notes] = await Promise.all([
    between('completions', 'date'),
    between('hoursLog', 'date'),
    between('journal', documentId()),
  ])
  return {
    marks: marks.docs.map((entry) => entry.data() as DoneMark),
    hours: hours.docs.map((entry) => entry.data() as HoursEntry),
    notes: notes.docs.map((entry) => ({ date: entry.id, text: String(entry.data().text ?? '') })),
  }
}

/** Uses the details saved with the mark, or the plan for marks made before those were kept. */
function describe(plan: Plan, mark: DoneMark) {
  const lesson = planForDay(plan, mark.date).lessons.find((item) => item.id === mark.lessonId)
  return {
    ...mark,
    subject: mark.subject ?? lesson?.subject ?? 'Other',
    title: mark.title ?? lesson?.title ?? 'Lesson no longer in the plan',
    minutes: mark.minutes ?? lesson?.minutes ?? 0,
  }
}

const mondayOf = (date: DateText) => addDays(date, -((weekdayOf(date) + 6) % 7))

export function Records({ db, plan, today }: { db: Firestore; plan: Plan; today: DateText }) {
  const monday = mondayOf(today)
  const [range, setRange] = useState({ from: monday, to: addDays(monday, 6) })
  const [subject, setSubject] = useState('')
  const [found, setFound] = useState<Found | 'loading' | 'error'>('loading')
  const { from, to } = range
  const backwards = to < from

  useEffect(() => {
    if (backwards) return
    let current = true
    setFound('loading')
    lookUp(db, from, to).then(
      (result) => current && setFound(result),
      () => current && setFound('error'),
    )
    return () => {
      current = false
    }
  }, [db, from, to, backwards])

  const quick = [
    { name: 'This week', from: monday, to: addDays(monday, 6) },
    { name: 'Last week', from: addDays(monday, -7), to: addDays(monday, -1) },
    { name: 'Whole school year', from: plan.settings.startDate, to: plan.settings.endDate },
  ]

  return (
    <>
      <h1>Look up records</h1>
      <section className="card no-print">
        <div className="button-row">
          {quick.map((choice) => (
            <button
              key={choice.name}
              type="button"
              className="button button-quiet"
              aria-pressed={choice.from === from && choice.to === to}
              onClick={() => setRange({ from: choice.from, to: choice.to })}
            >
              {choice.name}
            </button>
          ))}
        </div>
        <div className="button-row">
          <label className="field">
            From
            <input
              type="date"
              value={from}
              onChange={(e) => isDateText(e.target.value) && setRange({ from: e.target.value, to })}
            />
          </label>
          <label className="field">
            To
            <input
              type="date"
              value={to}
              onChange={(e) => isDateText(e.target.value) && setRange({ from, to: e.target.value })}
            />
          </label>
          <label className="field">
            Subject
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">All subjects</option>
              {subjectNames(plan).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <div aria-live="polite" className="stack-wide">
        {backwards && <p className="form-error">The “To” date is before the “From” date.</p>}
        {!backwards && found === 'loading' && <p>One moment…</p>}
        {!backwards && found === 'error' && (
          <p className="form-error">The records could not load. Check the internet, then try again.</p>
        )}
        {!backwards && typeof found === 'object' && (
          <Results plan={plan} found={found} from={from} to={to} subject={subject} />
        )}
      </div>
    </>
  )
}

interface ResultsProps {
  plan: Plan
  found: Found
  from: DateText
  to: DateText
  subject: string
}

function Results({ plan, found, from, to, subject }: ResultsProps) {
  const wanted = (item: { subject: string }) => subject === '' || item.subject === subject
  const byDate = (a: { date: DateText }, b: { date: DateText }) => a.date.localeCompare(b.date)

  const lessons = found.marks.map((mark) => describe(plan, mark)).filter(wanted).sort(byDate)
  const hours = found.hours.filter(wanted).sort(byDate)
  // Notes have no subject, and trips belong to "Field trips".
  const notes = subject === '' ? found.notes.filter((note) => note.text).sort(byDate) : []
  const trips =
    subject === '' || subject === 'Field trips'
      ? plan.events.filter((e) => e.date <= to && (e.endDate ?? e.date) >= from).sort(byDate)
      : []
  const totals = totalMinutes(hours)
  const days = [...new Set(lessons.map((lesson) => lesson.date))]

  return (
    <>
      <section className="card">
        <h2>
          {shortDate(from, to)}
          {subject && `: ${subject}`}
        </h2>
        <ul>
          <li>
            {lessons.length} finished lessons on {days.length} days (
            {hoursText(lessons.reduce((sum, lesson) => sum + lesson.minutes, 0))} planned)
          </li>
          <li>{hoursText(totals.total)} logged</li>
          <li>{hoursText(totals.core)} core</li>
          <li>{hoursText(totals.atHome)} at home</li>
          <li>{trips.length} trips and special days</li>
          {subject === '' && <li>{notes.length} journal notes</li>}
        </ul>
        <button type="button" className="button button-quiet no-print" onClick={() => window.print()}>
          Print
        </button>
      </section>
      <section className="card">
        <h2>Finished lessons</h2>
        {days.length === 0 && <p>None in these dates.</p>}
        {days.map((date) => (
          <div key={date}>
            <h3>{dayName(date)}</h3>
            <ul>
              {lessons
                .filter((lesson) => lesson.date === date)
                .map((lesson) => (
                  <li key={lesson.lessonId}>
                    {lesson.subject}: {lesson.title} ({lesson.minutes} min)
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Logged hours</h2>
        {hours.length === 0 ? <p>None in these dates.</p> : <HoursTable entries={hours} />}
      </section>
      {trips.length > 0 && (
        <section className="card">
          <h2>Trips and special days</h2>
          <ul>
            {trips.map((trip) => (
              <li key={trip.id}>
                {trip.endDate ? shortDate(trip.date, trip.endDate) : dayName(trip.date)}: {trip.title}
              </li>
            ))}
          </ul>
        </section>
      )}
      {notes.length > 0 && (
        <section className="card">
          <h2>Journal notes</h2>
          {notes.map((note) => (
            <div key={note.date}>
              <h3>{dayName(note.date)}</h3>
              <p className="note-text">{note.text}</p>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
