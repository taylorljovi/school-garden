import type { DateText } from './types'

const DAY_MS = 86_400_000

// UTC is used here only for counting days. It never touches the clock or a time zone.
function toDayNumber(date: DateText): number {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

function fromDayNumber(days: number): DateText {
  return new Date(days * DAY_MS).toISOString().slice(0, 10)
}

export function isDateText(value: unknown): value is DateText {
  return (
    typeof value === 'string' &&
    /^[12]\d{3}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(toDayNumber(value)) &&
    fromDayNumber(toDayNumber(value)) === value
  )
}

export function addDays(date: DateText, days: number): DateText {
  return fromDayNumber(toDayNumber(date) + days)
}

/** 0 is Sunday … 6 is Saturday. */
export function weekdayOf(date: DateText): number {
  return new Date(toDayNumber(date) * DAY_MS).getUTCDay()
}

/** Today's date in the family's time zone, whatever the device is set to. */
export function todayIn(timeZone: string, now: Date = new Date()): DateText {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function format(date: DateText, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(
    toDayNumber(date) * DAY_MS,
  )
}

/** For example "Tuesday, March 4, 2031". */
export function longDate(date: DateText): string {
  return format(date, { dateStyle: 'full' })
}

/** For example "Tuesday, March 4". */
export function dayName(date: DateText): string {
  return format(date, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** For example "Mar 4", or "Mar 4 – Mar 7" for a range. */
export function shortDate(start: DateText, end: DateText = start): string {
  const text = (date: DateText) => format(date, { month: 'short', day: 'numeric' })
  return end === start ? text(start) : `${text(start)} – ${text(end)}`
}

/** For example "March 2031", from "2031-03". */
export function monthName(month: string): string {
  return format(`${month}-01`, { month: 'long', year: 'numeric' })
}

export function addMonths(month: string, count: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7)
}

export function daysInMonth(month: string): DateText[] {
  const days: DateText[] = []
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) days.push(d)
  return days
}
