import type { Plan, Week } from './types'

export interface Area {
  key: string
  name: string
  /** Subject names in the plan that belong here. */
  subjects: string[]
  color: string
}

/** The big buttons on the Subjects page. */
export const AREAS: Area[] = [
  { key: 'math', name: 'Math', subjects: ['Math'], color: 'var(--math)' },
  { key: 'science', name: 'Science', subjects: ['Science'], color: 'var(--science)' },
  { key: 'history', name: 'History', subjects: ['History'], color: 'var(--history)' },
  {
    key: 'language-arts',
    name: 'Language Arts',
    subjects: ['Reading', 'Writing', 'Language Arts'],
    color: 'var(--reading)',
  },
  { key: 'arts', name: 'PE, Art, Music', subjects: ['PE', 'Art', 'Music'], color: 'var(--arts)' },
  { key: 'sign', name: 'Sign language', subjects: ['Sign language'], color: 'var(--sign)' },
  { key: 'garden', name: 'My garden', subjects: ['Garden'], color: 'var(--science)' },
  { key: 'burger-lab', name: 'Burger Lab', subjects: ['Burger Lab'], color: 'var(--history)' },
  { key: 'trips', name: 'Field trips', subjects: ['Field trips'], color: 'var(--pink)' },
]

export function areaFor(subject: string): Area | undefined {
  const name = subject.toLowerCase()
  return AREAS.find((area) => area.subjects.some((s) => s.toLowerCase() === name))
}

export function colorFor(subject: string): string {
  // Writing has its own color inside Language Arts.
  if (subject.toLowerCase() === 'writing') return 'var(--writing)'
  return areaFor(subject)?.color ?? 'var(--ink)'
}

/** This week and later weeks by date, then the weeks that are over. */
export function weeksFromNow(plan: Plan, today: string): { now: Week[]; earlier: Week[] } {
  const weeks = [...plan.weeks].sort((a, b) => a.startDate.localeCompare(b.startDate))
  return {
    now: weeks.filter((week) => week.endDate >= today),
    earlier: weeks.filter((week) => week.endDate < today),
  }
}
