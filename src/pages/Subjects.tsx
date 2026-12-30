import type { CSSProperties } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { Member } from '../live/useDayRecords'
import { dayName, shortDate } from '../plan/dates'
import { AREAS, colorFor, weeksFromNow, type Area } from '../plan/subjects'
import type { DateText, Plan, PlanEvent, Week } from '../plan/types'
import { isSafeUrl } from '../plan/validate'
import { BurgerLab, Garden } from './Projects'
import { ReadButton } from './ReadButton'

export function Subjects() {
  return (
    <>
      <h1>Subjects</h1>
      <ul className="subject-buttons">
        {AREAS.map((area) => (
          <li key={area.key}>
            <Link to={`/subjects/${area.key}`} style={{ background: area.color }}>
              {area.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

interface PageProps {
  plan: Plan
  today: DateText
  member: Member
}

export function SubjectPage({ plan, today, member }: PageProps) {
  const { key } = useParams()
  const area = AREAS.find((item) => item.key === key)
  if (!area) return <Navigate to="/subjects" replace />

  return (
    <>
      <p>
        <Link className="button button-quiet" to="/subjects">
          <span aria-hidden="true">←</span> All subjects
        </Link>
      </p>
      <h1 style={{ color: area.color }}>{area.name}</h1>
      {area.key === 'garden' && <Garden plan={plan} today={today} member={member} />}
      {area.key === 'burger-lab' && <BurgerLab plan={plan} member={member} />}
      {area.key === 'trips' && <Trips plan={plan} today={today} />}
      <EveryWeek plan={plan} area={area} />
      <Weeks plan={plan} area={area} today={today} />
      <Links plan={plan} area={area} />
    </>
  )
}

function inArea(area: Area, subject: string): boolean {
  return area.subjects.some((name) => name.toLowerCase() === subject.toLowerCase())
}

function topicsFor(plan: Plan, area: Area, week: Week) {
  const topics = plan.dailyBlocks
    .filter((block) => inArea(area, block.subject))
    .map((block) => ({
      subject: block.subject,
      topic: week.topics[block.id] || week.topics[block.subject] || '',
    }))
    .filter(({ topic }) => topic !== '')
  return topics.filter((item, i) => topics.findIndex((t) => t.topic === item.topic) === i)
}

function Weeks({ plan, area, today }: { plan: Plan; area: Area; today: DateText }) {
  const { now, earlier } = weeksFromNow(plan, today)
  const hasTopics = plan.weeks.some((week) => topicsFor(plan, area, week).length > 0)
  if (!hasTopics) return null

  const card = (week: Week) => {
    const topics = topicsFor(plan, area, week)
    const tables = area.key === 'math' ? week.timesTable : ''
    const spoken = topics.map(({ subject, topic }) => `${subject}. ${topic}.`).join(' ')
    const current = week.startDate <= today
    return (
      <li key={week.id} className="card">
        <h3>
          {shortDate(week.startDate, week.endDate)}
          {current && week.endDate >= today && <span className="tag">This week</span>}
        </h3>
        {topics.map(({ subject, topic }) => (
          <p key={topic}>
            {area.subjects.length > 1 && <strong style={{ color: colorFor(subject) }}>{subject}: </strong>}
            {topic}
          </p>
        ))}
        {tables && <p>Times tables: {tables}</p>}
        <ReadButton
          about={shortDate(week.startDate, week.endDate)}
          text={tables ? `${spoken} Times tables: ${tables}` : spoken}
        />
      </li>
    )
  }

  return (
    <>
      {now.length > 0 && (
        <section className="stack-wide">
          <h2>Weeks</h2>
          <ul className="card-list">{now.map(card)}</ul>
        </section>
      )}
      {earlier.length > 0 && (
        <section className="stack-wide">
          <h2>Weeks we finished</h2>
          <ul className="card-list">{earlier.map(card)}</ul>
        </section>
      )}
    </>
  )
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function weekdayWords(weekdays: number[]): string {
  if ([1, 2, 3, 4, 5].every((day) => weekdays.includes(day))) return 'Every school day'
  return [...weekdays].sort().map((day) => DAY_NAMES[day]).join(', ')
}

/** Lessons that are the same each week, such as PE or art. */
function EveryWeek({ plan, area }: { plan: Plan; area: Area }) {
  const blocks = plan.dailyBlocks.filter(
    (block) =>
      inArea(area, block.subject) &&
      !plan.weeks.some((week) => week.topics[block.id] || week.topics[block.subject]),
  )
  if (blocks.length === 0) return null
  return (
    <section className="stack-wide">
      <h2>Every week</h2>
      <ul className="card-list">
        {blocks.map((block) => (
          <li key={block.id} className="card">
            <h3>{block.label}</h3>
            <p>{weekdayWords(block.weekdays)}</p>
            {block.instruction && <p>{block.instruction}</p>}
            <ReadButton
              about={block.label}
              text={`${block.label}. ${weekdayWords(block.weekdays)}. ${block.instruction}`}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Trips({ plan, today }: { plan: Plan; today: DateText }) {
  const events = [...plan.events].sort((a, b) => a.date.localeCompare(b.date))
  const over = (event: PlanEvent) => (event.endDate ?? event.date) < today
  const groups = [
    { title: 'Coming up', items: events.filter((event) => !over(event)) },
    { title: 'Places we went', items: events.filter(over) },
  ].filter((group) => group.items.length > 0)

  return groups.map((group) => (
    <section key={group.title} className="stack-wide">
      <h2>{group.title}</h2>
      <ul className="card-list">
        {group.items.map((event) => {
          const when = event.endDate ? shortDate(event.date, event.endDate) : dayName(event.date)
          return (
            <li key={event.id} className="card">
              <h3>{event.title}</h3>
              <p>
                <Link to={`/day/${event.date}`}>{when}</Link>
              </p>
              {event.details && <p>{event.details}</p>}
              <ReadButton about={event.title} text={`${event.title}. ${when}. ${event.details}`} />
            </li>
          )
        })}
      </ul>
    </section>
  ))
}

function Links({ plan, area }: { plan: Plan; area: Area }) {
  const links = plan.links.filter((link) => inArea(area, link.subject) && isSafeUrl(link.url))
  if (links.length === 0) return null
  return (
    <section className="stack-wide">
      <h2>Links</h2>
      <ul className="link-list">
        {links.map((link) => (
          <li key={link.id} style={{ '--subject': area.color } as CSSProperties}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.title}
              <span className="sr-only"> (opens a new tab)</span>
              <span aria-hidden="true"> ↗</span>
            </a>
            {link.needsGrownUp && <span className="tag">Ask a grown-up</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
