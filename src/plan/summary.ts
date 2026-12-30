import { planForDay, schoolDays } from './schedule'
import type { DateText, Plan } from './types'

export interface PlanSummary {
  weeks: number
  schoolDays: number
  firstDay: DateText | null
  lastDay: DateText | null
  /** Each daily total found on regular days, and how many days have it. */
  dailyMinutes: { minutes: number; days: number }[]
  tripDays: number
}

export function summarize(plan: Plan): PlanSummary {
  const days = schoolDays(plan)
  const counts = new Map<number, number>()
  let tripDays = 0
  for (const date of days) {
    const day = planForDay(plan, date)
    if (day.events.some((event) => event.replacesRegularLessons)) {
      tripDays += 1
      continue
    }
    const minutes = day.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)
    counts.set(minutes, (counts.get(minutes) ?? 0) + 1)
  }
  return {
    weeks: plan.weeks.length,
    schoolDays: days.length,
    firstDay: days[0] ?? null,
    lastDay: days.at(-1) ?? null,
    dailyMinutes: [...counts].map(([minutes, n]) => ({ minutes, days: n })).sort((a, b) => b.days - a.days),
    tripDays,
  }
}
