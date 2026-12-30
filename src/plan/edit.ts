import { planForDay } from './schedule'
import type { DateText, Lesson, Override, Plan } from './types'
import { checkPlan, type PlanList } from './validate'

type Entry<L extends PlanList> = Plan[L][number]

export type Checked<T> = { item: T; problem: null } | { item: null; problem: string }

/** Checks one new or changed entry against the whole plan, so a save can never break it. */
export function checkEntry<L extends PlanList>(
  plan: Plan,
  list: L,
  entry: Record<string, unknown> & { id: string },
): Checked<Entry<L>> {
  const others = plan[list].filter((item) => item.id !== entry.id)
  const { plan: next, problems } = checkPlan({ ...plan, [list]: [...others, entry] })
  const item = next?.[list].find((saved) => saved.id === entry.id) as Entry<L> | undefined
  if (item) return { item, problem: null }
  return { item: null, problem: (problems[0] ?? 'Please check this.').replace(/^.*entry \d+: /, '') }
}

export const overrideId = (date: DateText, blockId: string) => `${date}_${blockId}`

/** A daily lesson as it would be without a parent's change to that date. */
export function lessonBefore(plan: Plan, date: DateText, blockId: string): Lesson | undefined {
  const overrides = plan.overrides.filter((o) => !(o.date === date && o.blockId === blockId))
  return planForDay({ ...plan, overrides }, date).lessons.find((lesson) => lesson.id === blockId)
}

type Details = Pick<Lesson, 'subject' | 'title' | 'minutes' | 'instruction' | 'order'>

/** Keeps only what is different, so later changes to the week still show. Null means no change. */
export function changeFor(before: Lesson, after: Details, date: DateText): Override | null {
  const change: Override = {
    id: overrideId(date, before.id),
    date,
    blockId: before.id,
    hidden: false,
    ...(after.subject !== before.subject && { subject: after.subject }),
    ...(after.title !== before.title && { title: after.title }),
    ...(after.minutes !== before.minutes && { minutes: after.minutes }),
    ...(after.instruction !== before.instruction && { instruction: after.instruction }),
    ...(after.order !== before.order && { order: after.order }),
  }
  return Object.keys(change).length > 4 ? change : null
}
