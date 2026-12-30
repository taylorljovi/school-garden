import { describe, expect, it } from 'vitest'
import { changeFor, checkEntry, lessonBefore } from './edit'
import { samplePlan } from './sample'
import { planForDay } from './schedule'
import { checkPlan } from './validate'

const { plan } = checkPlan(samplePlan())
if (!plan) throw new Error('bad sample')

describe('editing', () => {
  it('accepts a good entry and refuses one that would break the plan', () => {
    const trip = { id: 'new', date: '2031-03-20', title: 'Sample', replacesRegularLessons: true }
    expect(checkEntry(plan, 'events', trip).item?.title).toBe('Sample')
    expect(checkEntry(plan, 'events', { ...trip, endDate: '2031-03-01' }).problem).toBe(
      'it ends before it starts.',
    )
    const link = { id: 'l1', subject: 'Math', title: 'A', url: 'http://example.com' }
    expect(checkEntry(plan, 'links', link).item).toBeNull()
    const week = { id: 'w9', startDate: '2031-03-14', endDate: '2031-03-16', topics: {} }
    expect(checkEntry(plan, 'weeks', week).problem).toContain('overlap')
  })

  it('saves only what a parent changed', () => {
    const before = lessonBefore(plan, '2031-03-04', 'b-math')
    if (!before) throw new Error('missing lesson')
    expect(changeFor(before, before, '2031-03-04')).toBeNull()
    const change = changeFor(before, { ...before, minutes: 5 }, '2031-03-04')
    expect(change).toEqual({
      id: '2031-03-04_b-math', date: '2031-03-04', blockId: 'b-math', hidden: false, minutes: 5,
    })
    const changed = { ...plan, overrides: change ? [change] : [] }
    expect(planForDay(changed, '2031-03-04').lessons[0]?.minutes).toBe(5)
    // The lesson underneath is still the original.
    expect(lessonBefore(changed, '2031-03-04', 'b-math')?.minutes).toBe(30)
  })

  it('can import the plan part of a backup and skips the records', () => {
    const backup = { ...plan, completions: [{ id: 'x' }], journal: [], hoursLog: [] }
    const result = checkPlan(JSON.parse(JSON.stringify(backup)))
    expect(result.plan).toEqual(plan)
    expect(result.included).not.toContain('completions')
  })
})
