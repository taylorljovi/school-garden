import { describe, expect, it } from 'vitest'
import { samplePlan } from './sample'
import { isSchoolDay, nextLessonDay, nextSchoolDay, openingDay, planForDay, schoolDays } from './schedule'
import { summarize } from './summary'
import type { Plan } from './types'
import { checkPlan } from './validate'

function build(extra: Record<string, unknown> = {}): Plan {
  const { plan, problems } = checkPlan({ ...samplePlan(), ...extra })
  if (!plan) throw new Error(problems.join('\n'))
  return plan
}
const titles = (plan: Plan, date: string) => planForDay(plan, date).lessons.map((l) => l.title)

describe('school days', () => {
  it('leaves out weekends, days off, and days outside the school dates', () => {
    expect(schoolDays(build())).toEqual([
      '2031-03-04', '2031-03-05', '2031-03-07',
      '2031-03-10', '2031-03-11', '2031-03-12', '2031-03-13', '2031-03-14',
      '2031-03-20', '2031-03-21',
    ])
  })

  it('covers every day of a longer break, including its last day', () => {
    const plan = build()
    expect(isSchoolDay(plan, '2031-03-17')).toBe(false)
    expect(isSchoolDay(plan, '2031-03-19')).toBe(false)
    expect(planForDay(plan, '2031-03-18').dayOff?.reason).toBe('Sample break')
  })

  it('has no school on a weekend even when a week includes it', () => {
    const weeks = [{ startDate: '2031-03-03', endDate: '2031-03-09', topics: {} }]
    expect(isSchoolDay(build({ weeks }), '2031-03-08')).toBe(false)
  })

  it('finds the next school day', () => {
    const plan = build()
    expect(nextSchoolDay(plan, '2031-03-05')).toBe('2031-03-07')
    expect(nextSchoolDay(plan, '2031-03-14')).toBe('2031-03-20')
    expect(nextSchoolDay(plan, '2031-03-21')).toBeNull()
  })

  it('opens on the first school day before school starts, then on today', () => {
    const plan = build()
    expect(openingDay(plan, '2031-01-15')).toBe('2031-03-04')
    expect(openingDay(plan, '2031-03-08')).toBe('2031-03-08')
  })
})

describe('lessons for a day', () => {
  it('uses that weekday’s blocks in order, with that week’s topics', () => {
    const plan = build()
    expect(titles(plan, '2031-03-04')).toEqual(['Sample topic A'])
    expect(titles(plan, '2031-03-05')).toEqual(['Sample topic A', 'Draw'])
    expect(titles(plan, '2031-03-10')).toEqual(['Sample topic B', 'Sample shapes'])
  })

  it('shows only the trip when it replaces lessons', () => {
    const trip = planForDay(build(), '2031-03-12')
    expect(trip.isSchoolDay).toBe(true)
    expect(trip.lessons).toEqual([])
    expect(trip.events.map((e) => e.title)).toEqual(['Sample trip'])
  })

  it('keeps lessons on a special day that does not replace them', () => {
    expect(planForDay(build(), '2031-03-13').lessons).toHaveLength(1)
  })

  it('has no lessons on a day off or weekend', () => {
    expect(titles(build(), '2031-03-06')).toEqual([])
    expect(titles(build(), '2031-03-08')).toEqual([])
  })

  it('applies a parent’s changes to one day only', () => {
    const plan = build({
      overrides: [
        { date: '2031-03-05', blockId: 'b-math', title: 'Changed', minutes: 15, order: 9 },
        { date: '2031-03-07', blockId: 'b-math', hidden: true },
      ],
    })
    expect(titles(plan, '2031-03-05')).toEqual(['Draw', 'Changed'])
    expect(planForDay(plan, '2031-03-05').lessons[1]?.minutes).toBe(15)
    expect(titles(plan, '2031-03-07')).toEqual(['Draw'])
    expect(titles(plan, '2031-03-04')).toEqual(['Sample topic A'])
  })

  it('adds a parent’s lesson, even on a trip day', () => {
    const customLessons = [
      { id: 'c1', date: '2031-03-12', subject: 'Art', title: 'Added', minutes: 10 },
      { id: 'c2', date: '2031-03-04', subject: 'Art', title: 'First', minutes: 10, order: 0 },
    ]
    const plan = build({ customLessons })
    expect(titles(plan, '2031-03-12')).toEqual(['Added'])
    expect(titles(plan, '2031-03-04')).toEqual(['First', 'Sample topic A'])
  })
})

describe('unfinished lessons', () => {
  it('shifts past trips, weekends and days off', () => {
    const plan = build()
    expect(nextLessonDay(plan, '2031-03-05')).toBe('2031-03-07')
    expect(nextLessonDay(plan, '2031-03-11')).toBe('2031-03-13') // the 12th is a trip
    expect(nextLessonDay(plan, '2031-03-14')).toBe('2031-03-20')
    expect(nextLessonDay(plan, '2031-03-21')).toBeNull()
  })

  it('remembers which day a shifted lesson came from', () => {
    const customLessons = [
      { id: 'c1', date: '2031-03-07', subject: 'Math', title: 'Left over', minutes: 10, carriedFrom: '2031-03-05' },
    ]
    const lessons = planForDay(build({ customLessons }), '2031-03-07').lessons
    expect(lessons.filter((lesson) => lesson.carriedFrom === '2031-03-05')).toHaveLength(1)
    expect(lessons.filter((lesson) => !lesson.carriedFrom)).toHaveLength(2)
  })
})

describe('summary', () => {
  it('counts weeks, school days, trips and daily minutes', () => {
    expect(summarize(build())).toEqual({
      weeks: 3,
      schoolDays: 10,
      firstDay: '2031-03-04',
      lastDay: '2031-03-21',
      tripDays: 1,
      dailyMinutes: [
        { minutes: 50, days: 5 },
        { minutes: 30, days: 4 },
      ],
    })
  })
})
