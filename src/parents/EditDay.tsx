import type { Firestore } from 'firebase/firestore'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { isDateText, longDate, shortDate } from '../plan/dates'
import { changeFor, lessonBefore, overrideId } from '../plan/edit'
import { planForDay } from '../plan/schedule'
import type { DateText, Lesson, Plan } from '../plan/types'
import { ItemForm, subjectNames, type Field, type Values } from './forms'
import { deleteEntry, moveLesson, restoreLesson, saveEntry, type Outcome } from './save'

const FIELDS: Field[] = [
  { key: 'subject', label: 'Subject', type: 'subject' },
  { key: 'title', label: 'Short title', type: 'text' },
  { key: 'minutes', label: 'Minutes', type: 'number', min: 1, max: 600 },
  { key: 'instruction', label: 'Directions', type: 'area', optional: true },
  { key: 'date', label: 'Date (change it to move the lesson)', type: 'date' },
  { key: 'order', label: 'Place in the day (1 is first)', type: 'number', min: 0, max: 1000, step: 0.5 },
]

interface Props {
  db: Firestore
  plan: Plan
  opening: DateText
}

export function EditDay({ db, plan, opening }: Props) {
  const wanted = useParams().date
  const date = isDateText(wanted) ? wanted : opening
  const navigate = useNavigate()

  return (
    <>
      <h1>Lessons for a day</h1>
      <label className="field">
        Date
        <input
          type="date"
          value={date}
          onChange={(e) => {
            if (isDateText(e.target.value)) void navigate(`/parents/day/${e.target.value}`)
          }}
        />
      </label>
      <DayEditor key={date} db={db} plan={plan} date={date} />
    </>
  )
}

function DayEditor({ db, plan, date }: { db: Firestore; plan: Plan; date: DateText }) {
  const [open, setOpen] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const day = planForDay(plan, date)
  const subjects = subjectNames(plan)
  const trip = day.events.find((event) => event.replacesRegularLessons)
  const changes = plan.overrides.filter((change) => change.date === date)
  const hidden = day.isSchoolDay && !trip ? changes.filter((change) => change.hidden) : []
  const isChanged = (id: string) => changes.some((change) => change.blockId === id)

  const run = async (work: Promise<Outcome>, success: string) => setMessage((await work) ?? success)

  function save(lesson: Lesson, values: Values): Promise<Outcome> {
    const next = { ...lesson, ...values } as Lesson & { date: DateText }
    const { date: newDate, ...details } = next
    if (newDate !== date) return moveLesson(db, plan, details, date, newDate)
    if (lesson.source === 'custom') {
      const { carriedFrom } = lesson
      return saveEntry(db, plan, 'customLessons', lesson.id, { ...values, ...(carriedFrom && { carriedFrom }) })
    }

    const before = lessonBefore(plan, date, lesson.id)
    if (!before) return Promise.resolve('This lesson is no longer in the plan.')
    const change = changeFor(before, details, date)
    const id = overrideId(date, lesson.id)
    if (change) return saveEntry(db, plan, 'overrides', id, { ...change })
    return isChanged(lesson.id) ? deleteEntry(db, 'overrides', id) : Promise.resolve(null)
  }

  const hide = (lesson: Lesson) =>
    saveEntry(db, plan, 'overrides', overrideId(date, lesson.id), {
      ...changes.find((change) => change.blockId === lesson.id),
      date,
      blockId: lesson.id,
      hidden: true,
    })

  const undo = (blockId: string) => restoreLesson(db, date, blockId)

  function finish() {
    setOpen(null)
    setMessage('Saved.')
  }

  return (
    <>
      <h2>{longDate(date)}</h2>
      <p>
        <Link to={`/day/${date}`}>See her page for this day</Link>
      </p>
      {!day.isSchoolDay && (
        <p>
          No school{day.dayOff?.reason ? `: ${day.dayOff.reason}` : ''}. You can still add a lesson.
        </p>
      )}
      {trip && <p>“{trip.title}” takes the place of regular lessons.</p>}

      {open === 'new' ? (
        <ItemForm
          title="Add a lesson"
          fields={FIELDS}
          initial={{ date, minutes: 30, order: Math.ceil((day.lessons.at(-1)?.order ?? 0) + 1) }}
          subjects={subjects}
          onSave={(values) => saveEntry(db, plan, 'customLessons', null, values)}
          onDone={finish}
          onCancel={() => setOpen(null)}
        />
      ) : (
        <button type="button" className="button add-button" onClick={() => setOpen('new')}>
          Add a lesson
        </button>
      )}
      <p role="status">{message}</p>

      <ul className="edit-list">
        {day.lessons.map((lesson) =>
          open === lesson.id ? (
            <li key={lesson.id}>
              <ItemForm
                title={`Edit ${lesson.subject}`}
                fields={FIELDS}
                initial={{ ...lesson, date }}
                subjects={subjects}
                onSave={(values) => save(lesson, values)}
                onDone={finish}
                onCancel={() => setOpen(null)}
              />
            </li>
          ) : (
            <li key={lesson.id} className="edit-row">
              <div>
                <strong>{lesson.subject}</strong>: {lesson.title}
                <br />
                {lesson.minutes} minutes
                {lesson.source === 'custom' &&
                  (lesson.carriedFrom
                    ? ` · Shifted from ${shortDate(lesson.carriedFrom)}`
                    : ' · Added by a parent')}
                {lesson.source === 'daily' && isChanged(lesson.id) && ' · Changed for this day'}
              </div>
              <div className="button-row">
                <button type="button" className="button button-quiet" onClick={() => setOpen(lesson.id)}>
                  Edit or move<span className="sr-only"> {lesson.subject}</span>
                </button>
                {lesson.source === 'daily' ? (
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => void run(hide(lesson), 'Hidden for this day.')}
                  >
                    Hide<span className="sr-only"> {lesson.subject}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => {
                      if (!window.confirm(`Delete "${lesson.title}"? This can’t be undone.`)) return
                      void run(deleteEntry(db, 'customLessons', lesson.id), 'Deleted.')
                    }}
                  >
                    Delete<span className="sr-only"> {lesson.subject}</span>
                  </button>
                )}
                {lesson.source === 'daily' && isChanged(lesson.id) && (
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => void run(undo(lesson.id), 'Back to the regular lesson.')}
                  >
                    Undo changes<span className="sr-only"> to {lesson.subject}</span>
                  </button>
                )}
              </div>
            </li>
          ),
        )}
      </ul>

      {hidden.length > 0 && (
        <>
          <h3>Hidden or shifted to another day</h3>
          <ul className="edit-list">
            {hidden.map((change) => {
              const block = plan.dailyBlocks.find((item) => item.id === change.blockId)
              if (!block) return null
              return (
                <li key={change.id} className="edit-row">
                  <strong>{block.subject}</strong>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => void run(undo(change.blockId), 'Back on this day.')}
                  >
                    Put back<span className="sr-only"> {block.subject}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
