import type { Firestore } from 'firebase/firestore'
import { useRef, useState, type ChangeEvent } from 'react'
import { longDate } from '../plan/dates'
import { countSaved, PlanTooBigError, savePlan } from '../plan/store'
import { summarize } from '../plan/summary'
import { BackupButton } from './Backup'
import { checkPlan, type CheckResult, type PlanList } from '../plan/validate'

const LIST_NAMES: Record<PlanList, string> = {
  dailyBlocks: 'Daily schedule',
  weeks: 'Weeks',
  daysOff: 'Days off',
  events: 'Trips and special days',
  customLessons: 'Added lessons',
  overrides: 'One-day changes',
  links: 'Links',
  projects: 'Projects',
}

const MAX_BYTES = 5_000_000

type State =
  | { step: 'choose'; message?: string }
  | { step: 'problems'; problems: string[] }
  | { step: 'review'; checked: CheckResult; saved: Record<PlanList, number>; error?: string }
  | { step: 'busy'; text: string }
  | { step: 'done' }

export function ImportPlan({ db }: { db: Firestore }) {
  const [state, setState] = useState<State>({ step: 'choose' })
  const fileInput = useRef<HTMLInputElement>(null)

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be chosen again after a fix
    if (!file) return
    if (file.size > MAX_BYTES) {
      setState({ step: 'choose', message: 'That file is too big to be a plan.' })
      return
    }
    setState({ step: 'busy', text: 'Checking the file…' })

    let raw: unknown
    try {
      raw = JSON.parse(await file.text())
    } catch {
      setState({ step: 'choose', message: 'That file could not be read. Choose a .json plan file.' })
      return
    }
    const checked = checkPlan(raw)
    if (!checked.plan) {
      setState({ step: 'problems', problems: checked.problems })
      return
    }
    try {
      setState({ step: 'review', checked, saved: await countSaved(db) })
    } catch {
      setState({ step: 'choose', message: 'Could not reach the saved plan. Check the internet, then try again.' })
    }
  }

  async function save(review: Extract<State, { step: 'review' }>) {
    setState({ step: 'busy', text: 'Saving the plan…' })
    try {
      await savePlan(db, review.checked)
      setState({ step: 'done' })
    } catch (problem) {
      const error =
        problem instanceof PlanTooBigError
          ? 'This plan is too big to save in one go. Nothing was changed.'
          : 'The plan was not saved. Check the internet, then try again.'
      setState({ ...review, error })
    }
  }

  const chooser = (
    <>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={choose} />
      <button type="button" className="button" onClick={() => fileInput.current?.click()}>
        Choose a plan file
      </button>
    </>
  )

  return (
    <section className="card" aria-labelledby="import-title">
      <h2 id="import-title">Import a plan</h2>
      <div aria-live="polite" className="stack">
        {state.step === 'choose' && (
          <>
            <p>The file is checked first. Nothing changes until you say yes.</p>
            {state.message && <p className="form-error">{state.message}</p>}
          </>
        )}
        {state.step === 'busy' && <p>{state.text}</p>}
        {state.step === 'done' && <p className="good">The plan is saved.</p>}
        {state.step === 'problems' && (
          <>
            <p className="form-error">
              This file can’t be used yet. Nothing was changed. {state.problems.length} to fix:
            </p>
            <ul className="scroll-list">
              {state.problems.map((problem, index) => (
                <li key={index}>{problem}</li>
              ))}
            </ul>
          </>
        )}
        {state.step === 'review' && <Review db={db} checked={state.checked} saved={state.saved} />}
        {state.step === 'review' && state.error && <p className="form-error">{state.error}</p>}
      </div>
      {state.step === 'review' ? (
        <div className="button-row">
          <button type="button" className="button" onClick={() => void save(state)}>
            Yes, save this plan
          </button>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => setState({ step: 'choose' })}
          >
            Cancel
          </button>
        </div>
      ) : (
        state.step !== 'busy' && chooser
      )}
    </section>
  )
}

interface ReviewProps {
  db: Firestore
  checked: CheckResult
  saved: Record<PlanList, number>
}

function Review({ db, checked, saved }: ReviewProps) {
  const { plan, included, notes } = checked
  if (!plan) return null
  const summary = summarize(plan)
  const replacing = included.some((list) => saved[list] > 0)

  return (
    <>
      <h3>This file has</h3>
      <ul>
        <li>{summary.weeks} weeks</li>
        <li>
          {summary.schoolDays} school days, {summary.tripDays} of them trips in place of lessons
        </li>
        {summary.firstDay && <li>First day: {longDate(summary.firstDay)}</li>}
        {summary.lastDay && <li>Last day: {longDate(summary.lastDay)}</li>}
        {summary.dailyMinutes.map(({ minutes, days }) => (
          <li key={minutes}>
            {minutes} minutes a day on {days} regular days
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <>
          <h3>Please read</h3>
          <ul className="scroll-list">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </>
      )}
      <h3>What will change</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Part</th>
              <th scope="col">Saved now</th>
              <th scope="col">After import</th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(LIST_NAMES) as PlanList[]).map((list) => (
              <tr key={list}>
                <th scope="row">{LIST_NAMES[list]}</th>
                <td>{saved[list]}</td>
                <td>{included.includes(list) ? plan[list].length : 'No change'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {replacing && <strong>The parts above will replace what is saved now. </strong>}
        The site title, dates and hours goals will be saved too. Done marks, journal notes and
        logged hours are never changed.
      </p>
      {replacing && (
        <>
          <p className="form-error">Download a backup first, in case you want the old plan back.</p>
          <BackupButton db={db} />
        </>
      )}
    </>
  )
}
