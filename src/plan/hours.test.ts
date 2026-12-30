import { describe, expect, it } from 'vitest'
import { hoursCsv, hoursText, suggestHours, totalMinutes } from './hours'
import { samplePlan } from './sample'
import { planForDay } from './schedule'
import { checkPlan } from './validate'

describe('hours', () => {
  it('adds up total, core and at-home minutes', () => {
    const entry = { date: '2031-03-04', subject: 'Math', note: '' }
    expect(
      totalMinutes([
        { ...entry, minutes: 30, core: true, atHome: true },
        { ...entry, minutes: 20, core: true, atHome: false },
        { ...entry, minutes: 25, core: false, atHome: true },
      ]),
    ).toEqual({ total: 75, core: 50, atHome: 55, coreAtHome: 30 })
    expect(totalMinutes([])).toEqual({ total: 0, core: 0, atHome: 0, coreAtHome: 0 })
  })

  it('suggests hours only for finished lessons, joined by subject', () => {
    const { plan } = checkPlan({
      ...samplePlan(),
      customLessons: [
        { id: 'c1', date: '2031-03-05', subject: 'Math', title: 'More', minutes: 10 },
      ],
    })
    if (!plan) throw new Error('bad sample')
    const { lessons } = planForDay(plan, '2031-03-05')
    const suggest = (...ids: string[]) =>
      suggestHours('2031-03-05', lessons, new Set(ids), plan.settings).map((e) => [e.subject, e.minutes, e.core])
    expect(suggest()).toEqual([])
    expect(suggest('b-math', 'c1')).toEqual([['Math', 40, true]])
    expect(suggest('b-math', 'b-art')).toEqual([['Math', 30, true], ['Art', 20, false]])
  })

  it('writes hours in words', () => {
    expect([0, 45, 60, 125].map(hoursText)).toEqual(['0 min', '45 min', '1 h', '2 h 5 min'])
  })

  it('makes a CSV that is safe to open in a spreadsheet', () => {
    const entry = { date: '2031-03-04', subject: 'Math', minutes: 45, core: true, atHome: false }
    const [head, quoted, formula] = hoursCsv([
      { ...entry, note: 'Said "wow", twice' },
      { ...entry, note: '=1+1' },
    ]).split('\r\n')
    expect(head).toBe('Date,Subject,Minutes,Hours,Core,At home,Note')
    expect(quoted).toBe('2031-03-04,Math,45,0.75,Yes,No,"Said ""wow"", twice"')
    expect(formula).toBe("2031-03-04,Math,45,0.75,Yes,No,'=1+1")
  })
})
