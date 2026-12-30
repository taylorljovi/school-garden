import { collection, doc, onSnapshot, type Firestore } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { Plan } from '../plan/types'
import { checkPlan, PLAN_LISTS } from '../plan/validate'

export type LivePlan =
  | { status: 'loading' | 'offline' | 'empty' | 'damaged' | 'error' }
  | { status: 'ready'; plan: Plan }

/** The saved plan, kept up to date while the page is open. */
export function usePlan(db: Firestore): LivePlan {
  const [live, setLive] = useState<LivePlan>({ status: 'loading' })

  useEffect(() => {
    const raw: Record<string, unknown> = {}
    const loaded = new Set<string>()
    let hasSettings = false

    function publish(part: string, fromCache: boolean) {
      if (!fromCache) loaded.add(part)
      if (loaded.size <= PLAN_LISTS.length) {
        // An answer from the device before the server has answered means no internet.
        if (fromCache) setLive({ status: 'offline' })
        return
      }
      if (!hasSettings) return setLive({ status: 'empty' })
      const { plan } = checkPlan(raw)
      setLive(plan ? { status: 'ready', plan } : { status: 'damaged' })
    }

    const options = { includeMetadataChanges: true }
    const fail = () => setLive({ status: 'error' })
    const stops = [
      onSnapshot(
        doc(db, 'settings', 'main'),
        options,
        (snapshot) => {
          hasSettings = snapshot.exists()
          raw.settings = snapshot.data()
          publish('settings', snapshot.metadata.fromCache)
        },
        fail,
      ),
      ...PLAN_LISTS.map((list) =>
        onSnapshot(
          collection(db, list),
          options,
          (snapshot) => {
            raw[list] = snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }))
            publish(list, snapshot.metadata.fromCache)
          },
          fail,
        ),
      ),
    ]
    return () => stops.forEach((stop) => stop())
  }, [db])

  return live
}
