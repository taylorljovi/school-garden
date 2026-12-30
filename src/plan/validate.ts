import { isDateText } from './dates'
import type { Plan, PlantHeight } from './types'

export const PLAN_LISTS = [
  'dailyBlocks',
  'weeks',
  'daysOff',
  'events',
  'customLessons',
  'overrides',
  'links',
  'projects',
] as const
export type PlanList = (typeof PLAN_LISTS)[number]

/** Family records. An import must never touch these. */
const RECORDS = ['completions', 'journal', 'hoursLog', 'members']

export interface CheckResult {
  /** Null when there are problems. */
  plan: Plan | null
  /** Lists that were in the file. Lists left out of the file are not changed. */
  included: PlanList[]
  problems: string[]
  notes: string[]
}

type Item = Record<string, unknown>

function isItem(value: unknown): value is Item {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSafeUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

/** Reads one entry field by field, and collects every problem in plain words. */
class Reader {
  private used = new Set<string>()

  constructor(
    private item: Item,
    private where: string,
    private problems: string[],
  ) {}

  private take(key: string): unknown {
    this.used.add(key)
    return this.item[key] ?? undefined
  }

  problem(text: string): void {
    this.problems.push(`${this.where}: ${text}`)
  }

  has(key: string): boolean {
    return (this.item[key] ?? undefined) !== undefined
  }

  text(key: string, fallback?: string): string {
    const value = this.take(key)
    if (value === undefined && fallback !== undefined) return fallback
    if (typeof value === 'string' && (value.trim() || fallback !== undefined)) return value.trim()
    this.problem(`"${key}" needs some text.`)
    return ''
  }

  date(key: string): string {
    const value = this.take(key)
    if (isDateText(value)) return value
    this.problem(`"${key}" needs a real date like 2031-03-04.`)
    return ''
  }

  number(key: string, min: number, max: number, fallback?: number): number {
    const value = this.take(key)
    if (value === undefined && fallback !== undefined) return fallback
    if (typeof value === 'number' && value >= min && value <= max) return value
    this.problem(`"${key}" needs a number from ${min} to ${max}.`)
    return min
  }

  whole(key: string, min: number, max: number, fallback?: number): number {
    const value = this.number(key, min, max, fallback)
    if (!Number.isInteger(value)) this.problem(`"${key}" needs a whole number.`)
    return value
  }

  flag(key: string, fallback?: boolean): boolean {
    const value = this.take(key)
    if (value === undefined && fallback !== undefined) return fallback
    if (typeof value === 'boolean') return value
    this.problem(`"${key}" needs to be true or false.`)
    return false
  }

  list(key: string): unknown[] {
    const value = this.take(key)
    if (Array.isArray(value)) return value
    this.problem(`"${key}" needs a list.`)
    return []
  }

  group(key: string, fallback?: Item): Item {
    const value = this.take(key)
    if (value === undefined && fallback !== undefined) return fallback
    if (isItem(value)) return value
    this.problem(`"${key}" needs a group of values.`)
    return {}
  }

  /** The optional last day of something that starts on `start`. */
  lastDay(start: string): { endDate?: string } {
    if (!this.has('endDate')) return {}
    const endDate = this.date('endDate')
    if (start && endDate && endDate < start) this.problem('it ends before it starts.')
    return endDate ? { endDate } : {}
  }

  unused(): string[] {
    return Object.keys(this.item).filter((key) => !this.used.has(key))
  }
}

/** Keeps good plant heights and skips anything else. */
function readHeights(raw: Item): Record<string, PlantHeight> {
  const heights: Record<string, PlantHeight> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!isItem(value)) continue
    const { date, plant, inches } = value
    if (isDateText(date) && typeof plant === 'string' && typeof inches === 'number') {
      heights[key] = { date, plant, inches }
    }
  }
  return heights
}

export function checkPlan(raw: unknown): CheckResult {
  const problems: string[] = []
  const notes: string[] = []
  const ignored = new Map<string, Set<string>>()

  if (!isItem(raw)) {
    return { plan: null, included: [], problems: ['This file is not a plan.'], notes }
  }

  for (const key of Object.keys(raw)) {
    if (key === 'settings' || (PLAN_LISTS as readonly string[]).includes(key)) continue
    notes.push(
      RECORDS.includes(key)
        ? `"${key}" in the file will be skipped. Importing never changes family records.`
        : `"${key}" in the file is not part of a plan and will be skipped.`,
    )
  }

  function noteUnused(list: string, reader: Reader) {
    for (const key of reader.unused()) {
      const keys = ignored.get(list) ?? new Set()
      ignored.set(list, keys.add(key))
    }
  }

  function readList<T extends { id: string }>(
    list: PlanList,
    makeId: (item: Item, index: number) => string,
    read: (reader: Reader, id: string, index: number) => T,
  ): T[] {
    const value = (raw as Item)[list]
    if (value === undefined) return []
    if (!Array.isArray(value)) {
      problems.push(`"${list}" needs to be a list.`)
      return []
    }
    const seen = new Set<string>()
    return value.flatMap((item: unknown, index) => {
      const where = `${list}, entry ${index + 1}`
      if (!isItem(item)) {
        problems.push(`${where}: this is not a group of values.`)
        return []
      }
      const reader = new Reader(item, where, problems)
      const id = reader.text('id', '') || makeId(item, index)
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) {
        reader.problem('"id" can only use letters, numbers, - and _.')
      }
      if (seen.has(id)) reader.problem(`the id "${id}" is used twice.`)
      seen.add(id)
      const result = read(reader, id, index)
      noteUnused(list, reader)
      return [result]
    })
  }

  function readSettings(): Plan['settings'] {
    const reader = new Reader(isItem(raw) && isItem(raw.settings) ? raw.settings : {}, 'settings', problems)
    const goals = new Reader(reader.group('hoursGoals'), 'settings, hoursGoals', problems)
    const settings = {
      siteTitle: reader.text('siteTitle'),
      timeZone: reader.text('timeZone', 'America/Chicago'),
      startDate: reader.date('startDate'),
      endDate: reader.date('endDate'),
      hoursGoals: {
        total: goals.number('total', 0, 10000),
        core: goals.number('core', 0, 10000),
        atHome: goals.number('atHome', 0, 10000),
      },
      coreSubjects: reader.list('coreSubjects').filter((s): s is string => typeof s === 'string'),
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: settings.timeZone })
    } catch {
      reader.problem('"timeZone" is not a known time zone.')
    }
    if (settings.startDate && settings.endDate && settings.endDate < settings.startDate) {
      reader.problem('the school year ends before it starts.')
    }
    noteUnused('settings', reader)
    noteUnused('settings, hoursGoals', goals)
    return settings
  }

  const dated = (prefix: string) => (item: Item, index: number) =>
    `${prefix}-${isDateText(item.date) ? item.date : 'x'}-${index + 1}`

  const plan: Plan = {
    settings: readSettings(),
    dailyBlocks: readList(
      'dailyBlocks',
      (_, index) => `block-${index + 1}`,
      (r, id, index) => {
        const weekdays = r.list('weekdays')
        const valid = weekdays.filter(
          (day): day is number => Number.isInteger(day) && Number(day) >= 0 && Number(day) <= 6,
        )
        if (valid.length === 0 || valid.length !== weekdays.length) {
          r.problem('"weekdays" needs numbers from 0 (Sunday) to 6 (Saturday).')
        }
        return {
          id,
          order: r.number('order', 0, 1000, index + 1),
          subject: r.text('subject'),
          label: r.text('label'),
          minutes: r.whole('minutes', 1, 600),
          weekdays: valid,
          instruction: r.text('instruction', ''),
        }
      },
    ),
    weeks: readList(
      'weeks',
      (_, index) => `week-${String(index + 1).padStart(2, '0')}`,
      (r, id, index) => {
        const topics: Record<string, string> = {}
        for (const [subject, topic] of Object.entries(r.group('topics'))) {
          if (typeof topic === 'string') topics[subject] = topic.trim()
          else r.problem(`the topic for "${subject}" needs to be text.`)
        }
        const week = {
          id,
          number: r.whole('number', 1, 100, index + 1),
          startDate: r.date('startDate'),
          endDate: r.date('endDate'),
          topics,
          timesTable: r.text('timesTable', ''),
        }
        if (week.startDate && week.endDate && week.endDate < week.startDate) {
          r.problem('it ends before it starts.')
        }
        return week
      },
    ),
    daysOff: readList('daysOff', dated('off'), (r, id) => {
      const date = r.date('date')
      return { id, date, ...r.lastDay(date), reason: r.text('reason', '') }
    }),
    events: readList('events', dated('event'), (r, id) => {
      const date = r.date('date')
      return {
        id,
        date,
        ...r.lastDay(date),
        title: r.text('title'),
        details: r.text('details', ''),
        replacesRegularLessons: r.flag('replacesRegularLessons'),
      }
    }),
    customLessons: readList('customLessons', dated('custom'), (r, id, index) => ({
      id,
      date: r.date('date'),
      order: r.number('order', 0, 1000, 100 + index),
      subject: r.text('subject'),
      title: r.text('title'),
      minutes: r.whole('minutes', 1, 600),
      instruction: r.text('instruction', ''),
      ...(r.has('carriedFrom') && { carriedFrom: r.date('carriedFrom') }),
    })),
    overrides: readList(
      'overrides',
      (item) => `${String(item.date)}_${String(item.blockId)}`,
      (r, id) => ({
        id,
        date: r.date('date'),
        blockId: r.text('blockId'),
        hidden: r.flag('hidden', false),
        ...(r.has('order') && { order: r.number('order', 0, 1000) }),
        ...(r.has('subject') && { subject: r.text('subject') }),
        ...(r.has('title') && { title: r.text('title') }),
        ...(r.has('minutes') && { minutes: r.whole('minutes', 1, 600) }),
        ...(r.has('instruction') && { instruction: r.text('instruction', '') }),
      }),
    ),
    links: readList(
      'links',
      (_, index) => `link-${index + 1}`,
      (r, id) => {
        const url = r.text('url')
        if (url && !isSafeUrl(url)) r.problem('"url" must be a web address starting with https://.')
        return {
          id,
          subject: r.text('subject'),
          title: r.text('title'),
          url,
          needsGrownUp: r.flag('needsGrownUp', false),
        }
      },
    ),
    projects: readList(
      'projects',
      () => 'unknown',
      (r, id) => {
        if (id !== 'garden' && id !== 'burgerLab') {
          r.problem('"id" must be "garden" or "burgerLab".')
        }
        return {
          id: id as 'garden' | 'burgerLab',
          title: r.text('title'),
          content: r.group('content', {}),
          heights: readHeights(r.group('heights', {})),
        }
      },
    ),
  }

  // Checks across the whole plan.
  if (plan.dailyBlocks.length === 0) problems.push('The plan has no daily schedule ("dailyBlocks").')
  if (plan.weeks.length === 0) problems.push('The plan has no weeks ("weeks").')

  const weeks = [...plan.weeks].sort((a, b) => a.startDate.localeCompare(b.startDate))
  weeks.forEach((week, index) => {
    const next = weeks[index + 1]
    if (next && week.endDate >= next.startDate) {
      problems.push(`Weeks ${week.number} and ${next.number} overlap.`)
    }
  })

  const blockIds = new Set(plan.dailyBlocks.map((block) => block.id))
  for (const lesson of plan.customLessons) {
    if (blockIds.has(lesson.id)) {
      problems.push(`The added lesson "${lesson.title}" has the same id as a daily block.`)
    }
  }
  for (const change of plan.overrides) {
    if (!blockIds.has(change.blockId)) {
      notes.push(`A change on ${change.date} is for a daily block that is not in this plan.`)
    }
  }
  const topicKeys = new Set(plan.dailyBlocks.flatMap((block) => [block.id, block.subject]))
  const unmatched = new Set(
    plan.weeks.flatMap((week) => Object.keys(week.topics)).filter((key) => !topicKeys.has(key)),
  )
  if (unmatched.size > 0) {
    notes.push(`These weekly topics do not match a daily block: ${[...unmatched].join(', ')}.`)
  }
  for (const [list, keys] of ignored) {
    notes.push(`${list}: these fields are not used and will be left out: ${[...keys].join(', ')}.`)
  }

  return {
    plan: problems.length === 0 ? plan : null,
    included: PLAN_LISTS.filter((list) => raw[list] !== undefined),
    problems,
    notes,
  }
}
