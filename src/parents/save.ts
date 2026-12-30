import {
  collection,
  deleteDoc,
  doc,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { checkEntry } from '../plan/edit'
import type { DateText, Lesson, Override, Plan } from '../plan/types'
import type { PlanList } from '../plan/validate'

/** A message to show, or null when it worked. */
export type Outcome = string | null

/** Runs one save and turns a failure into plain words. */
export async function attempt(work: () => Promise<unknown>): Promise<Outcome> {
  if (!navigator.onLine) return 'No internet right now. Nothing was saved.'
  try {
    await work()
    return null
  } catch {
    return 'That did not save. Check the internet, then try again.'
  }
}

export const newId = (db: Firestore, list: string) => doc(collection(db, list)).id

export async function saveEntry(
  db: Firestore,
  plan: Plan,
  list: PlanList,
  id: string | null,
  values: Record<string, unknown>,
): Promise<Outcome> {
  const checked = checkEntry(plan, list, { ...values, id: id ?? newId(db, list) })
  if (!checked.item) return checked.problem
  const { id: savedId, ...data } = checked.item
  return attempt(() => setDoc(doc(db, list, savedId), data))
}

export const deleteEntry = (db: Firestore, list: PlanList, id: string) =>
  attempt(() => deleteDoc(doc(db, list, id)))

/** Moves a lesson to another date: hidden on the old day and added to the new one. */
export async function moveLesson(
  db: Firestore,
  plan: Plan,
  lesson: Lesson,
  from: DateText,
  to: DateText,
): Promise<Outcome> {
  const { source, id, ...details } = lesson
  const newLessonId = source === 'custom' ? id : newId(db, 'customLessons')
  const checked = checkEntry(plan, 'customLessons', { ...details, id: newLessonId, date: to })
  if (!checked.item) return checked.problem
  const { id: savedId, ...data } = checked.item

  const batch = writeBatch(db)
  batch.set(doc(db, 'customLessons', savedId), data)
  if (source === 'daily') {
    const hide: Omit<Override, 'id'> = { date: from, blockId: id, hidden: true }
    batch.set(doc(db, 'overrides', `${from}_${id}`), hide)
  }
  return attempt(() => batch.commit())
}

/** The ID of a daily lesson's shifted copy, so it can be found again to undo the shift. */
export const shiftedId = (from: DateText, blockId: string) => `shift-${from}-${blockId}`

/** Shifts unfinished lessons to another day, where they are extras to pick from. */
export async function shiftLessons(
  db: Firestore,
  plan: Plan,
  lessons: Lesson[],
  from: DateText,
  to: DateText,
): Promise<Outcome> {
  const batch = writeBatch(db)
  for (const { source, ...lesson } of lessons) {
    const id = source === 'custom' ? lesson.id : shiftedId(from, lesson.id)
    const carriedFrom = lesson.carriedFrom ?? from
    const checked = checkEntry(plan, 'customLessons', { ...lesson, id, date: to, carriedFrom })
    if (!checked.item) return checked.problem
    const { id: savedId, ...data } = checked.item
    batch.set(doc(db, 'customLessons', savedId), data)
    if (source === 'daily') {
      batch.set(doc(db, 'overrides', `${from}_${lesson.id}`), { date: from, blockId: lesson.id, hidden: true })
    }
  }
  return attempt(() => batch.commit())
}

/** Puts a daily lesson back to normal, and takes back its shifted copy if there is one. */
export function restoreLesson(db: Firestore, date: DateText, blockId: string): Promise<Outcome> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'overrides', `${date}_${blockId}`))
  batch.delete(doc(db, 'customLessons', shiftedId(date, blockId)))
  return attempt(() => batch.commit())
}

export function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
