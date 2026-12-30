import type { Firestore } from 'firebase/firestore'
import { useState } from 'react'
import { todayIn } from '../plan/dates'
import { readBackup, removePlan } from '../plan/store'
import { attempt, download } from './save'

export function BackupButton({ db }: { db: Firestore }) {
  const [message, setMessage] = useState('')

  async function run() {
    setMessage('Getting everything ready…')
    const problem = await attempt(async () => {
      const backup = await readBackup(db)
      const name = `school-backup-${todayIn('America/Chicago')}.json`
      download(name, 'application/json', JSON.stringify(backup, null, 2))
    })
    setMessage(problem ? 'The backup did not work. Check the internet, then try again.' : 'Backup downloaded.')
  }

  return (
    <div className="stack">
      <button type="button" className="button button-quiet" onClick={() => void run()}>
        Download a backup
      </button>
      <p role="status">{message}</p>
    </div>
  )
}

export function RemovePlan({ db }: { db: Firestore }) {
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')

  async function remove() {
    setMessage('Removing the plan…')
    const problem = await attempt(() => removePlan(db))
    setMessage(problem ? 'The plan was not fully removed. Check the internet, then try again.' : 'The plan is removed.')
    if (!problem) setAsking(false)
  }

  return (
    <section className="card">
      <h2>Remove the whole plan</h2>
      <p>
        This takes away the lessons, weeks, trips, days off, links and projects. It keeps done marks,
        journal notes, logged hours, plant heights and logins.
      </p>
      {asking ? (
        <>
          <p className="form-error">Download a backup first. The plan can’t come back without it.</p>
          <BackupButton db={db} />
          <div className="button-row">
            <button type="button" className="button" onClick={() => void remove()}>
              Yes, remove the plan
            </button>
            <button type="button" className="button button-quiet" onClick={() => setAsking(false)}>
              Keep the plan
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="button button-quiet" onClick={() => setAsking(true)}>
          Remove the whole plan
        </button>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
