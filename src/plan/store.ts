import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { PLAN_LISTS, type CheckResult, type PlanList } from './validate'

/** Firestore's limit for one all-or-nothing save. */
const MAX_CHANGES = 500

export class PlanTooBigError extends Error {}

/** How many entries are saved now, so a parent can see what would be replaced. */
export async function countSaved(db: Firestore): Promise<Record<PlanList, number>> {
  const counts = await Promise.all(
    PLAN_LISTS.map(async (list) => [list, (await getDocsFromServer(collection(db, list))).size]),
  )
  return Object.fromEntries(counts) as Record<PlanList, number>
}

/** Reads the saved plan in the same shape as an import file. Null when nothing is saved. */
export async function readSavedPlan(db: Firestore): Promise<Record<string, unknown> | null> {
  const settings = await getDocFromServer(doc(db, 'settings', 'main'))
  if (!settings.exists()) return null
  const lists = await Promise.all(
    PLAN_LISTS.map(async (list) => {
      const saved = await getDocsFromServer(collection(db, list))
      return [list, saved.docs.map((entry) => ({ ...entry.data(), id: entry.id }))]
    }),
  )
  return { settings: settings.data(), ...Object.fromEntries(lists) }
}

/**
 * Replaces the settings and the lists that were in the file, all or nothing.
 * Only plan collections are named here, so done marks, journal and hours cannot be touched.
 */
export async function savePlan(db: Firestore, checked: CheckResult): Promise<void> {
  const { plan, included } = checked
  if (!plan) throw new Error('The plan has problems')

  const batch = writeBatch(db)
  let changes = 1
  batch.set(doc(db, 'settings', 'main'), plan.settings)

  for (const list of included) {
    const saved = await getDocsFromServer(collection(db, list))
    const savedHeights = new Map(saved.docs.map((entry) => [entry.id, entry.data().heights]))
    const keep = new Set<string>()
    for (const item of plan[list]) {
      const { id, ...data } = item
      keep.add(id)
      // Plant heights are a family record, so they carry over to the new plan.
      const extra =
        'heights' in item ? { heights: { ...savedHeights.get(id), ...item.heights } } : {}
      batch.set(doc(db, list, id), { ...data, ...extra })
      changes += 1
    }
    for (const entry of saved.docs) {
      if (keep.has(entry.id) || Object.keys(savedHeights.get(entry.id) ?? {}).length > 0) continue
      batch.delete(entry.ref)
      changes += 1
    }
  }

  if (changes > MAX_CHANGES) throw new PlanTooBigError()
  await batch.commit()
}
