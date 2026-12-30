import { describe, expect, it } from 'vitest'
import { samplePlan } from './sample'
import { checkPlan, isSafeUrl } from './validate'

const withChange = (change: Record<string, unknown>) => checkPlan({ ...samplePlan(), ...change })

describe('checking an import file', () => {
  it('accepts a good plan and remembers which lists were in it', () => {
    const result = checkPlan(samplePlan())
    expect(result.problems).toEqual([])
    expect(result.notes).toEqual([])
    expect(result.plan?.weeks).toHaveLength(3)
    expect(result.included).toEqual(['dailyBlocks', 'weeks', 'daysOff', 'events', 'links'])
  })

  it('rejects things that are not a plan', () => {
    for (const bad of [null, [], 'text', 5, {}]) expect(checkPlan(bad).plan).toBeNull()
  })

  it('never takes family records from the file', () => {
    const result = withChange({ completions: [{ id: 'x' }], hoursLog: [], journal: [], members: [] })
    expect(result.plan).not.toBeNull()
    expect(Object.keys(result.plan ?? {})).not.toContain('completions')
    expect(result.included).not.toContain('completions')
    expect(result.notes).toHaveLength(4)
  })

  it('names the entry that has a problem', () => {
    const result = withChange({ daysOff: [{ date: '2031-02-30' }] })
    expect(result.plan).toBeNull()
    expect(result.problems).toEqual(['daysOff, entry 1: "date" needs a real date like 2031-03-04.'])
  })

  it.each([
    ['backwards week', { weeks: [{ startDate: '2031-03-07', endDate: '2031-03-03', topics: {} }] }],
    ['overlapping weeks', { weeks: [
      { startDate: '2031-03-03', endDate: '2031-03-10', topics: {} },
      { startDate: '2031-03-10', endDate: '2031-03-14', topics: {} },
    ] }],
    ['repeated id', { daysOff: [{ id: 'a', date: '2031-03-06' }, { id: 'a', date: '2031-03-07' }] }],
    ['id with a slash', { daysOff: [{ id: 'a/b', date: '2031-03-06' }] }],
    ['bad weekday', { dailyBlocks: [{ subject: 'Math', label: 'A', minutes: 5, weekdays: [7] }] }],
    ['no minutes', { dailyBlocks: [{ subject: 'Math', label: 'A', weekdays: [1] }] }],
    ['unknown project', { projects: [{ id: 'other', title: 'A' }] }],
    ['list that is not a list', { events: {} }],
  ])('rejects: %s', (_, change) => {
    expect(withChange(change).plan).toBeNull()
  })

  it('warns about fields it would leave out', () => {
    const result = withChange({ daysOff: [{ date: '2031-03-06', colour: 'x' }] })
    expect(result.plan).not.toBeNull()
    expect(result.notes[0]).toContain('colour')
  })

  it('allows only https links', () => {
    expect(isSafeUrl('https://example.com/a?b=1')).toBe(true)
    for (const bad of ['http://example.com', 'javascript:alert(1)', 'https://a:b@example.com', 'example.com', '']) {
      expect(isSafeUrl(bad)).toBe(false)
    }
    const links = [{ subject: 'Math', title: 'A', url: 'http://example.com' }]
    expect(withChange({ links }).plan).toBeNull()
  })
})
