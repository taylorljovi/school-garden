import type { DateText, HoursEntry, Lesson, Settings } from './types'

export interface HoursTotals {
  total: number
  core: number
  atHome: number
}

/** Totals in minutes. Adding whole minutes avoids rounding mistakes. */
export function totalMinutes(entries: HoursEntry[]): HoursTotals {
  const totals: HoursTotals = { total: 0, core: 0, atHome: 0 }
  for (const entry of entries) {
    totals.total += entry.minutes
    if (entry.core) totals.core += entry.minutes
    if (entry.atHome) totals.atHome += entry.minutes
  }
  return totals
}

/** One suggested entry per subject from finished lessons. A parent confirms before saving. */
export function suggestHours(
  date: DateText,
  lessons: Lesson[],
  finishedIds: ReadonlySet<string>,
  settings: Settings,
): HoursEntry[] {
  const minutes = new Map<string, number>()
  for (const lesson of lessons) {
    if (!finishedIds.has(lesson.id)) continue
    minutes.set(lesson.subject, (minutes.get(lesson.subject) ?? 0) + lesson.minutes)
  }
  return [...minutes].map(([subject, total]) => ({
    date,
    subject,
    minutes: total,
    note: '',
    core: settings.coreSubjects.includes(subject),
    atHome: true,
  }))
}
