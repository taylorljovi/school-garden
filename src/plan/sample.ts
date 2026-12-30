/** A made-up plan for tests. It has no real dates, trips or lessons. */
export function samplePlan() {
  return {
    settings: {
      siteTitle: 'Sample',
      timeZone: 'America/Chicago',
      startDate: '2031-03-04',
      endDate: '2031-03-21',
      hoursGoals: { total: 10, core: 6, atHome: 4 },
      coreSubjects: ['Math'],
    },
    dailyBlocks: [
      { id: 'b-art', order: 2, subject: 'Art', label: 'Draw', minutes: 20, weekdays: [1, 3, 5], instruction: 'Draw a cube.' },
      { id: 'b-math', order: 1, subject: 'Math', label: 'Numbers', minutes: 30, weekdays: [1, 2, 3, 4, 5], instruction: 'Count.' },
    ],
    weeks: [
      { id: 'w1', number: 1, startDate: '2031-03-03', endDate: '2031-03-07', topics: { Math: 'Sample topic A' }, timesTable: '2' },
      { id: 'w2', number: 2, startDate: '2031-03-10', endDate: '2031-03-14', topics: { Math: 'Sample topic B', 'b-art': 'Sample shapes' }, timesTable: '3' },
      { id: 'w3', number: 3, startDate: '2031-03-17', endDate: '2031-03-21', topics: {}, timesTable: '' },
    ],
    daysOff: [
      { id: 'off1', date: '2031-03-06', reason: 'Sample holiday' },
      { id: 'off2', date: '2031-03-17', endDate: '2031-03-19', reason: 'Sample break' },
    ],
    events: [
      { id: 'e1', date: '2031-03-12', title: 'Sample trip', details: '', replacesRegularLessons: true },
      { id: 'e2', date: '2031-03-13', title: 'Sample visit', details: '', replacesRegularLessons: false },
    ],
    links: [{ id: 'l1', subject: 'Math', title: 'Sample', url: 'https://example.com/', needsGrownUp: true }],
  }
}
