import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useState, type FormEvent } from 'react'
import { useDone, type Member } from '../live/useDayRecords'
import { isDateText, longDate, shortDate } from '../plan/dates'
import { hoursCsv, hoursText, suggestHours, totalMinutes } from '../plan/hours'
import { planForDay } from '../plan/schedule'
import type { DateText, HoursEntry, Plan } from '../plan/types'
import { EditList, subjectNames, type Field, type Values } from './forms'
import { attempt, download, newId } from './save'

export type SavedHours = HoursEntry & { id: string }

const FIELDS: Field[] = [
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'subject', label: 'Subject', type: 'subject' },
  { key: 'minutes', label: 'Minutes', type: 'number', min: 1, max: 1440 },
  { key: 'core', label: 'Core hours', type: 'check' },
  { key: 'atHome', label: 'At home', type: 'check' },
  { key: 'note', label: 'Note', type: 'area', optional: true },
]

function useHours(db: Firestore): SavedHours[] | 'loading' | 'error' {
  const [hours, setHours] = useState<SavedHours[] | 'loading' | 'error'>('loading')
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'hoursLog'),
        (snapshot) =>
          setHours(
            snapshot.docs
              .map((entry) => ({ ...(entry.data() as HoursEntry), id: entry.id }))
              .sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject)),
          ),
        () => setHours('error'),
      ),
    [db],
  )
  return hours
}

interface Props {
  plan: Plan
  member: Member
  today: DateText
}

export function Hours({ plan, member, today }: Props) {
  const { db } = member
  const hours = useHours(db)
  const [date, setDate] = useState(today)

  if (hours === 'loading') return <p role="status">One moment…</p>
  if (hours === 'error') return <p className="form-error">The hours could not load. Refresh to try again.</p>

  function save(id: string | null, values: Values) {
    const { note, ...rest } = values
    const entry = { ...rest, note: String(note ?? '').slice(0, 1000) }
    return attempt(() => setDoc(doc(db, 'hoursLog', id ?? newId(db, 'hoursLog')), entry))
  }

  return (
    <>
      <h1>Hours log</h1>
      <Totals entries={hours} plan={plan} />

      <section className="card no-print">
        <h2>Log this day</h2>
        <label className="field">
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => isDateText(e.target.value) && setDate(e.target.value)}
          />
        </label>
        <LogDay
          key={date}
          plan={plan}
          member={member}
          date={date}
          logged={hours.filter((entry) => entry.date === date)}
        />
      </section>

      <div className="button-row no-print">
        <button
          type="button"
          className="button button-quiet"
          onClick={() =>
            // The mark at the front helps spreadsheets read special letters.
            download(`hours-${today}.csv`, 'text/csv;charset=utf-8', `\uFEFF${hoursCsv([...hours].reverse())}`)
          }
        >
          Download as CSV
        </button>
        <button type="button" className="button button-quiet" onClick={() => window.print()}>
          Print
        </button>
      </div>

      <HoursTable entries={hours} className="print-only" />
      <section className="stack-wide no-print">
        <h2>All logged hours</h2>
        <EditList
          noun="time entry"
          items={hours}
          fields={FIELDS}
          blank={{ date, atHome: true }}
          subjects={subjectNames(plan)}
          name={(entry) => `${entry.subject}, ${shortDate(entry.date)}`}
          detail={(entry) =>
            [
              hoursText(entry.minutes),
              entry.core ? 'Core' : 'Not core',
              entry.atHome ? 'At home' : 'Not at home',
              entry.note,
            ]
              .filter(Boolean)
              .join(' · ')
          }
          onSave={save}
          onDelete={(id) => attempt(() => deleteDoc(doc(db, 'hoursLog', id)))}
        />
      </section>
    </>
  )
}

function Totals({ entries, plan }: { entries: HoursEntry[]; plan: Plan }) {
  const totals = totalMinutes(entries)
  const goals = plan.settings.hoursGoals
  const rows = [
    { name: 'Total hours', minutes: totals.total, goal: goals.total },
    { name: 'Core hours', minutes: totals.core, goal: goals.core },
    { name: 'Hours at home', minutes: totals.atHome, goal: goals.atHome },
  ]
  return (
    <section className="card">
      <h2>Totals</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Hours</th>
              <th scope="col">Logged</th>
              <th scope="col">Goal</th>
              <th scope="col">Left</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, minutes, goal }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{hoursText(minutes)}</td>
                <td>{goal} h</td>
                <td>{minutes >= goal * 60 ? 'Goal met' : hoursText(Math.round(goal * 60 - minutes))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Core hours that were at home: {hoursText(totals.coreAtHome)}</p>
    </section>
  )
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-')

interface LogDayProps extends Omit<Props, 'today'> {
  date: DateText
  logged: SavedHours[]
}

/** Suggests hours from finished lessons. Nothing is saved until a parent confirms. */
function LogDay({ plan, member, date, logged }: LogDayProps) {
  const { done } = useDone(member, date)
  const [message, setMessage] = useState('')
  const day = planForDay(plan, date)
  const trip = day.events.find((event) => event.replacesRegularLessons)

  const suggested: (HoursEntry | (Omit<HoursEntry, 'minutes'> & { minutes: null }))[] = [
    ...suggestHours(date, day.lessons, done, plan.settings),
    ...(trip
      ? [{ date, subject: 'Field trips', minutes: null, note: trip.title, core: false, atHome: false }]
      : []),
  ]
  const fresh = suggested.filter((entry) => !logged.some((saved) => saved.subject === entry.subject))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const batch = writeBatch(member.db)
    let count = 0
    fresh.forEach((entry, index) => {
      if (!data.has(`use${index}`)) return
      count += 1
      // The same day and subject always use the same ID, so two parents can't log it twice.
      batch.set(doc(member.db, 'hoursLog', `${date}_${slug(entry.subject)}`), {
        date,
        subject: entry.subject,
        minutes: Number(data.get(`minutes${index}`)),
        note: entry.note.slice(0, 1000),
        core: data.has(`core${index}`),
        atHome: data.has(`home${index}`),
      })
    })
    if (count === 0) return setMessage('Check at least one box under "Log".')
    setMessage('Saving…')
    setMessage((await attempt(() => batch.commit())) ?? 'Saved.')
  }

  return (
    <>
      <h3>{longDate(date)}</h3>
      {logged.length > 0 && (
        <p>
          Already logged: {hoursText(totalMinutes(logged).total)} (
          {logged.map((entry) => entry.subject).join(', ')})
        </p>
      )}
      {fresh.length === 0 ? (
        <p>
          {logged.length > 0
            ? 'Nothing new to suggest.'
            : 'No finished lessons on this day. Use “Add a time entry” below to log time yourself.'}
        </p>
      ) : (
        <form key={fresh.map((entry) => `${entry.subject}${entry.minutes}`).join()} onSubmit={save} className="stack">
          <p>Check these, change anything you need, then save.</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Log</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Minutes</th>
                  <th scope="col">Core</th>
                  <th scope="col">At home</th>
                </tr>
              </thead>
              <tbody>
                {fresh.map((entry, index) => (
                  <tr key={entry.subject}>
                    <td>
                      <input type="checkbox" name={`use${index}`} defaultChecked aria-label={`Log ${entry.subject}`} />
                    </td>
                    <th scope="row">{entry.subject}</th>
                    <td>
                      <input
                        type="number"
                        name={`minutes${index}`}
                        min={1}
                        max={1440}
                        required
                        defaultValue={entry.minutes ?? ''}
                        aria-label={`${entry.subject} minutes`}
                      />
                    </td>
                    <td>
                      <input type="checkbox" name={`core${index}`} defaultChecked={entry.core} aria-label={`${entry.subject} is core`} />
                    </td>
                    <td>
                      <input type="checkbox" name={`home${index}`} defaultChecked={entry.atHome} aria-label={`${entry.subject} was at home`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="submit" className="button">
            Save these hours
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </>
  )
}

export function HoursTable({ entries, className = '' }: { entries: HoursEntry[]; className?: string }) {
  return (
    <div className={`table-wrap ${className}`}>
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Subject</th>
            <th scope="col">Time</th>
            <th scope="col">Core</th>
            <th scope="col">At home</th>
            <th scope="col">Note</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr key={index}>
              <td>{shortDate(entry.date)}</td>
              <td>{entry.subject}</td>
              <td>{hoursText(entry.minutes)}</td>
              <td>{entry.core ? 'Yes' : 'No'}</td>
              <td>{entry.atHome ? 'Yes' : 'No'}</td>
              <td>{entry.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
