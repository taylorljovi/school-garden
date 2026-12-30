import { addDays, weekdayOf } from './dates'
import type { DateText, DayOff, Lesson, Plan, PlanEvent, Week } from './types'

export interface DayPlan {
  date: DateText
  isSchoolDay: boolean
  week: Week | null
  dayOff: DayOff | null
  events: PlanEvent[]
  lessons: Lesson[]
}

function covers(item: { date: DateText; endDate?: DateText }, date: DateText): boolean {
  return item.date <= date && date <= (item.endDate ?? item.date)
}

function weekFor(plan: Plan, date: DateText): Week | null {
  return plan.weeks.find((week) => week.startDate <= date && date <= week.endDate) ?? null
}

function dayOffFor(plan: Plan, date: DateText): DayOff | null {
  return plan.daysOff.find((dayOff) => covers(dayOff, date)) ?? null
}

/** Monday to Friday, inside a week of the plan, and not a day off. */
export function isSchoolDay(plan: Plan, date: DateText): boolean {
  const weekday = weekdayOf(date)
  return (
    weekday !== 0 &&
    weekday !== 6 &&
    date >= plan.settings.startDate &&
    date <= plan.settings.endDate &&
    weekFor(plan, date) !== null &&
    dayOffFor(plan, date) === null
  )
}

function dailyLessons(plan: Plan, date: DateText, week: Week): Lesson[] {
  const weekday = weekdayOf(date)
  const lessons: Lesson[] = []
  for (const block of plan.dailyBlocks) {
    if (!block.weekdays.includes(weekday)) continue
    const change = plan.overrides.find((o) => o.date === date && o.blockId === block.id)
    if (change?.hidden) continue
    const subject = change?.subject ?? block.subject
    lessons.push({
      id: block.id,
      order: change?.order ?? block.order,
      subject,
      title: change?.title ?? (week.topics[block.id] || week.topics[subject] || block.label),
      minutes: change?.minutes ?? block.minutes,
      instruction: change?.instruction ?? block.instruction,
      source: 'daily',
    })
  }
  return lessons
}

/** Daily blocks with that week's topics, then parents' changes, then added lessons. */
export function planForDay(plan: Plan, date: DateText): DayPlan {
  const week = weekFor(plan, date)
  const schoolDay = isSchoolDay(plan, date)
  const events = plan.events.filter((event) => covers(event, date))
  const replaced = events.some((event) => event.replacesRegularLessons)

  const daily = schoolDay && week && !replaced ? dailyLessons(plan, date, week) : []
  const custom = plan.customLessons
    .filter((lesson) => lesson.date === date)
    .map(
      ({ id, order, subject, title, minutes, instruction, carriedFrom }): Lesson => ({
        id,
        order,
        subject,
        title,
        minutes,
        instruction,
        source: 'custom',
        ...(carriedFrom && { carriedFrom }),
      }),
    )

  return {
    date,
    isSchoolDay: schoolDay,
    week,
    dayOff: dayOffFor(plan, date),
    events,
    lessons: [...daily, ...custom].sort((a, b) => a.order - b.order),
  }
}

export function schoolDays(plan: Plan): DateText[] {
  const days: DateText[] = []
  const { startDate, endDate } = plan.settings
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    if (isSchoolDay(plan, date)) days.push(date)
  }
  return days
}

/** The first school day after this date, or null when the plan is over. */
export function nextSchoolDay(plan: Plan, after: DateText): DateText | null {
  return schoolDays(plan).find((date) => date > after) ?? null
}

/** The next day with regular lessons, so unfinished work never lands on a trip. */
export function nextLessonDay(plan: Plan, after: DateText): DateText | null {
  const free = (date: DateText) =>
    !plan.events.some((event) => event.replacesRegularLessons && covers(event, date))
  return schoolDays(plan).find((date) => date > after && free(date)) ?? null
}

/** The day the home page opens on: today, or the first day if school has not started. */
export function openingDay(plan: Plan, today: DateText): DateText {
  return today < plan.settings.startDate ? (schoolDays(plan)[0] ?? today) : today
}
