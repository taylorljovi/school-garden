import { describe, expect, it } from 'vitest'
import { addDays, isDateText, longDate, todayIn, weekdayOf } from './dates'

describe('dates', () => {
  it('accepts only real dates', () => {
    expect(isDateText('2032-02-29')).toBe(true)
    for (const bad of ['2031-02-29', '2031-13-01', '2031-3-4', '03/04/2031', '', null, 20310304]) {
      expect(isDateText(bad)).toBe(false)
    }
  })

  it('counts days across months, years and clock changes', () => {
    expect(addDays('2031-12-31', 1)).toBe('2032-01-01')
    expect(addDays('2031-03-01', -1)).toBe('2031-02-28')
    // Clocks change on 2031-03-09 and 2031-11-02 in Chicago.
    expect(addDays('2031-03-08', 2)).toBe('2031-03-10')
    expect(addDays('2031-11-01', 2)).toBe('2031-11-03')
  })

  it('knows the weekday', () => {
    expect(weekdayOf('2031-03-04')).toBe(2)
    expect(longDate('2031-03-04')).toBe('Tuesday, March 4, 2031')
  })

  it('uses the Chicago day, not the UTC day', () => {
    // 11:30 at night in Chicago is already the next day in UTC.
    expect(todayIn('America/Chicago', new Date('2031-03-05T05:30:00Z'))).toBe('2031-03-04')
    expect(todayIn('America/Chicago', new Date('2031-03-05T06:00:00Z'))).toBe('2031-03-05')
    expect(todayIn('America/Chicago', new Date('2031-07-05T04:59:00Z'))).toBe('2031-07-04')
    expect(todayIn('America/Chicago', new Date('2031-07-05T05:00:00Z'))).toBe('2031-07-05')
  })
})
