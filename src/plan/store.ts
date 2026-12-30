import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  Timestamp,
  writeBatch,
  type DocumentReference,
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

const RECORD_LISTS = ['completions', 'journal', 'hoursLog'] as const

/** Times become text, so the file can be read by anyone. */
function plain(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value instanceof Timestamp ? value.toDate().toISOString() : value,
    ]),
  )
}

/** Everything in one group: the plan in import-file shape, then the family records. */
export async function readBackup(db: Firestore): Promise<Record<string, unknown>> {
  const settings = await getDocFromServer(doc(db, 'settings', 'main'))
  const lists = await Promise.all(
    [...PLAN_LISTS, ...RECORD_LISTS].map(async (list) => {
      const saved = await getDocsFromServer(collection(db, list))
      return [list, saved.docs.map((entry) => ({ ...plain(entry.data()), id: entry.id }))]
    }),
  )
  return {
    ...(settings.exists() && { settings: settings.data() }),
    ...Object.fromEntries(lists),
  }
}

/**
 * Removes the plan only. Done marks, journal, hours and roles are not named here,
 * and plant heights are kept because they are family records too.
 */
export async function removePlan(db: Firestore): Promise<void> {
  const gone: DocumentReference[] = [doc(db, 'settings', 'main')]
  const batches = [writeBatch(db)]
  for (const list of PLAN_LISTS) {
    const saved = await getDocsFromServer(collection(db, list))
    for (const entry of saved.docs) {
      const heights: unknown = entry.data().heights
      if (list === 'projects' && Object.keys(heights ?? {}).length > 0) {
        batches[0]?.set(entry.ref, { title: 'My garden', content: {}, heights })
      } else {
        gone.push(entry.ref)
      }
    }
  }
  gone.forEach((ref, index) => {
    if (index > 0 && index % (MAX_CHANGES - 10) === 0) batches.push(writeBatch(db))
    batches.at(-1)?.delete(ref)
  })
  for (const batch of batches) await batch.commit()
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
