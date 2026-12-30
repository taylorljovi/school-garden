import type { Firestore } from 'firebase/firestore'
import { useState } from 'react'
import { CheckDay } from './CheckDay'
import { ImportPlan } from './ImportPlan'

export function Parents({ db }: { db: Firestore }) {
  // Changes after an import, so "Check a day" loads the new plan.
  const [version, setVersion] = useState(0)
  return (
    <>
      <h1>Parents</h1>
      <ImportPlan db={db} onImported={() => setVersion((n) => n + 1)} />
      <CheckDay key={version} db={db} />
    </>
  )
}
