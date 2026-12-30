import { Link, useParams } from 'react-router'
import { addMonths, dayName, daysInMonth, longDate, monthName, shortDate, weekdayOf } from '../plan/dates'
import { openingDay, planForDay } from '../plan/schedule'
import type { DateText, Plan } from '../plan/types'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function look(plan: Plan, date: DateText) {
  const day = planForDay(plan, date)
  if (day.events.some((event) => event.replacesRegularLessons)) return { kind: 'big', word: 'Trip' }
  if (day.events.length > 0) return { kind: 'big', word: 'Big day' }
  return day.isSchoolDay ? { kind: 'school', word: 'School' } : { kind: 'off', word: 'No school' }
}

export function Calendar({ plan, today }: { plan: Plan; today: DateText }) {
  const first = plan.settings.startDate.slice(0, 7)
  const last = plan.settings.endDate.slice(0, 7)
  const wanted = useParams().month ?? openingDay(plan, today).slice(0, 7)
  const month = !/^\d{4}-(0[1-9]|1[0-2])$/.test(wanted) || wanted < first ? first : wanted > last ? last : wanted

  const days = daysInMonth(month)
  const start = days[0] ?? `${month}-01`
  const end = days.at(-1) ?? start
  const inMonth = (item: { date: DateText; endDate?: DateText }) =>
    item.date <= end && (item.endDate ?? item.date) >= start
  const events = plan.events.filter(inMonth).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <>
      <div className="day-top">
        {month > first ? (
          <Link className="button button-quiet" to={`/calendar/${addMonths(month, -1)}`}>
            <span aria-hidden="true">←</span> {monthName(addMonths(month, -1)).split(' ')[0]}
          </Link>
        ) : (
          <span />
        )}
        <h1>{monthName(month)}</h1>
        {month < last ? (
          <Link className="button button-quiet" to={`/calendar/${addMonths(month, 1)}`}>
            {monthName(addMonths(month, 1)).split(' ')[0]} <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <span />
        )}
      </div>

      <div className="month">
        <div className="weekday-row" aria-hidden="true">
          {WEEKDAYS.map((name) => (
            <span key={name}>{name.slice(0, 3)}</span>
          ))}
        </div>
        <ol className="month-days">
          {days.map((date, index) => {
            const { kind, word } = look(plan, date)
            return (
              <li key={date} style={index === 0 ? { gridColumnStart: weekdayOf(date) + 1 } : undefined}>
                <Link
                  to={`/day/${date}`}
                  className={`day day-${kind}`}
                  aria-current={date === today ? 'date' : undefined}
                >
                  <span className="sr-only">{longDate(date)}: </span>
                  <span className="day-number" aria-hidden="true">
                    <span className="day-weekday">{WEEKDAYS[weekdayOf(date)]?.slice(0, 3)} </span>
                    {Number(date.slice(8))}
                  </span>
                  <span>{word}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>

      {events.length > 0 && (
        <section className="card">
          <h2>Big days</h2>
          <ul className="plain-list">
            {events.map((event) => (
              <li key={event.id}>
                <Link to={`/day/${event.date}`}>{event.title}</Link>
                <br />
                {event.endDate ? shortDate(event.date, event.endDate) : dayName(event.date)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
