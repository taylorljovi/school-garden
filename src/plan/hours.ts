import type { DateText, HoursEntry, Lesson, Settings } from './types'

export interface HoursTotals {
  total: number
  core: number
  atHome: number
  /** Core hours that were also at home. */
  coreAtHome: number
}

/** Totals in minutes. Adding whole minutes avoids rounding mistakes. */
export function totalMinutes(entries: HoursEntry[]): HoursTotals {
  const totals: HoursTotals = { total: 0, core: 0, atHome: 0, coreAtHome: 0 }
  for (const entry of entries) {
    totals.total += entry.minutes
    if (entry.core) totals.core += entry.minutes
    if (entry.atHome) totals.atHome += entry.minutes
    if (entry.core && entry.atHome) totals.coreAtHome += entry.minutes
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

/** For example "2 h 5 min". */
export function hoursText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

function csvCell(value: string | number): string {
  let text = String(value)
  // Stops a spreadsheet from running a note as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function hoursCsv(entries: HoursEntry[]): string {
  const rows = entries.map((entry) => [
    entry.date,
    entry.subject,
    entry.minutes,
    (entry.minutes / 60).toFixed(2),
    entry.core ? 'Yes' : 'No',
    entry.atHome ? 'Yes' : 'No',
    entry.note,
  ])
  return [['Date', 'Subject', 'Minutes', 'Hours', 'Core', 'At home', 'Note'], ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
}
