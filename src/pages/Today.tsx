import { useId, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useDone, useNote, type Member } from '../live/useDayRecords'
import { addDays, dayName } from '../plan/dates'
import { nextSchoolDay, openingDay, planForDay } from '../plan/schedule'
import { colorFor } from '../plan/subjects'
import type { DateText, Lesson, Plan, PlanEvent } from '../plan/types'
import { GardenStrip } from './GardenStrip'
import { ReadButton, useReader } from './ReadButton'

interface Props {
  plan: Plan
  today: DateText
  date: DateText
  member: Member
}

export function Today({ plan, today, date, member }: Props) {
  const day = planForDay(plan, date)
  const { done, toggle, failed } = useDone(member, date)
  const opening = openingDay(plan, today)
  const beforeStart = today < plan.settings.startDate && date === opening
  const noLessons = !day.isSchoolDay && day.events.length === 0

  return (
    <>
      <div className="day-top">
        <Link className="button button-quiet" to={`/day/${addDays(date, -1)}`}>
          <span aria-hidden="true">←</span> Previous<span className="sr-only"> day</span>
        </Link>
        <h1>{dayName(date)}</h1>
        <Link className="button button-quiet" to={`/day/${addDays(date, 1)}`}>
          Next<span className="sr-only"> day</span> <span aria-hidden="true">→</span>
        </Link>
      </div>
      {date === today && <p className="day-tag">Today</p>}
      {beforeStart && <p className="day-tag">Your first day of school</p>}
      {date !== opening && (
        <p className="day-tag">
          <Link to="/">{opening === today ? 'Go to today' : 'Go to the first day'}</Link>
        </p>
      )}

      {day.lessons.length > 0 && <GardenStrip lessons={day.lessons} done={done} />}
      {failed && (
        <p className="form-error" role="alert">
          That did not save. Ask a grown-up to check the internet.
        </p>
      )}

      {noLessons && (
        <NoSchool
          title={date === today ? 'No school today' : 'No school this day'}
          reason={day.dayOff?.reason ?? ''}
          next={nextSchoolDay(plan, date)}
        />
      )}
      {day.events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
      {day.lessons.length > 0 && (
        <ul className="lessons">
          {day.lessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              help={lessonHelp(lesson, day.week?.timesTable ?? '')}
              done={done.has(lesson.id)}
              onToggle={member.role === 'student' ? () => toggle(lesson.id) : null}
            />
          ))}
        </ul>
      )}
      <Note member={member} date={date} />
    </>
  )
}

function lessonHelp(lesson: Lesson, timesTable: string): string {
  const tables = lesson.subject === 'Math' && timesTable ? `Times tables: ${timesTable}` : ''
  return [lesson.instruction, tables].filter(Boolean).join(' ')
}

interface LessonCardProps {
  lesson: Lesson
  help: string
  done: boolean
  /** Null for parents, who see her marks but do not make them here. */
  onToggle: (() => void) | null
}

function LessonCard({ lesson, help, done, onToggle }: LessonCardProps) {
  const reader = useReader()
  const [reading, setReading] = useState(false)
  const title = lesson.title === lesson.subject ? '' : lesson.title
  const spoken = [lesson.subject, title, help].filter(Boolean).join('. ')
  // With reading on, the words show while they are read. Otherwise a chevron opens them.
  const [open, setOpen] = useState(false)
  const helpId = useId()
  const hasChevron = !reader && help !== ''
  const showHelp = help !== '' && (reader ? reading : open)

  return (
    <li className="lesson" style={{ '--subject': colorFor(lesson.subject) } as CSSProperties}>
      <div className="tile">
        <strong>{lesson.minutes}</strong>
        <span>min</span>
      </div>
      <div className="lesson-words">
        <h2>{lesson.subject}</h2>
        {title && <p>{title}</p>}
      </div>
      {hasChevron && (
        <button
          type="button"
          className="chevron"
          aria-expanded={open}
          aria-controls={helpId}
          onClick={() => setOpen(!open)}
        >
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M5 9l7 7 7-7" />
          </svg>
          <span className="sr-only">What to do: {lesson.subject}</span>
        </button>
      )}
      <p id={helpId} className="help" hidden={!showHelp}>
        {help}
      </p>
      <div className="button-row">
        <ReadButton about={lesson.subject} text={spoken} onReading={setReading} />
        {onToggle ? (
          <button
            type="button"
            className="button done-button"
            aria-pressed={done}
            onClick={onToggle}
          >
            {done && <span aria-hidden="true">✓ </span>}I did it
            <span className="sr-only">: {lesson.subject}</span>
          </button>
        ) : (
          done && <p className="done-mark">✓ Done</p>
        )}
      </div>
    </li>
  )
}

function EventCard({ event }: { event: PlanEvent }) {
  return (
    <section className="big-day">
      <p className="big-day-tag">{event.replacesRegularLessons ? 'Trip day!' : 'Big day!'}</p>
      <h2>{event.title}</h2>
      {event.details && <p>{event.details}</p>}
      <ReadButton about={event.title} text={`${event.title}. ${event.details}`} />
    </section>
  )
}

function NoSchool({ title, reason, next }: { title: string; reason: string; next: DateText | null }) {
  return (
    <section className="no-school">
      <span className="sun" aria-hidden="true" />
      <h2>{title}</h2>
      {reason && <p>{reason}</p>}
      <p>Have fun!</p>
      {next && (
        <Link className="button" to={`/day/${next}`}>
          Next school day: {dayName(next)}
        </Link>
      )}
    </section>
  )
}

function Note({ member, date }: { member: Member; date: DateText }) {
  const { saved, save } = useNote(member.db, date)
  const [draft, setDraft] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const changed = draft !== null && draft !== saved

  async function keep() {
    if (draft === null || !changed) return
    setMessage('Saving…')
    try {
      await save(draft)
      // Keep typing safe: only let go of the draft that was saved.
      setDraft((now) => (now === draft ? null : now))
      setMessage('Saved!')
    } catch {
      setMessage('That did not save. Ask a grown-up to check the internet.')
    }
  }

  return (
    <section className="card note">
      <label htmlFor="note">
        <h2>{member.role === 'student' ? 'My note' : 'Her note'}</h2>
      </label>
      <textarea
        id="note"
        rows={3}
        maxLength={1900}
        disabled={saved === null}
        value={draft ?? saved ?? ''}
        onChange={(e) => {
          setDraft(e.target.value)
          setMessage('')
        }}
        onBlur={() => void keep()}
      />
      <div className="button-row">
        <button type="button" className="button" onClick={() => void keep()}>
          Save
        </button>
        <p role="status">{message}</p>
      </div>
    </section>
  )
}
