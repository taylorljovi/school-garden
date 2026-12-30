import { describe, expect, it } from 'vitest'
import { addMonths, daysInMonth, monthName, shortDate } from './dates'
import { samplePlan } from './sample'
import { areaFor, colorFor, weeksFromNow } from './subjects'
import { checkPlan } from './validate'

describe('subject pages', () => {
  const { plan } = checkPlan(samplePlan())
  if (!plan) throw new Error('bad sample')
  const numbers = (today: string) => {
    const { now, earlier } = weeksFromNow(plan, today)
    return [now.map((w) => w.number), earlier.map((w) => w.number)]
  }

  it('puts the current week first and finished weeks last', () => {
    expect(numbers('2031-01-01')).toEqual([[1, 2, 3], []])
    expect(numbers('2031-03-14')).toEqual([[2, 3], [1]])
    // On the weekend between, the next week comes first.
    expect(numbers('2031-03-15')).toEqual([[3], [1, 2]])
  })

  it('finds the page and color for a subject', () => {
    expect(areaFor('reading')?.key).toBe('language-arts')
    expect(colorFor('Writing')).toBe('var(--writing)')
    expect(colorFor('Something new')).toBe('var(--ink)')
  })
})

describe('months', () => {
  it('moves between months and lists their days', () => {
    expect(addMonths('2031-12', 1)).toBe('2032-01')
    expect(addMonths('2031-01', -1)).toBe('2030-12')
    expect(daysInMonth('2032-02')).toHaveLength(29)
    expect(monthName('2031-03')).toBe('March 2031')
    expect(shortDate('2031-03-04', '2031-03-07')).toBe('Mar 4 – Mar 7')
  })
})
