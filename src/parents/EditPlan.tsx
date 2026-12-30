import { doc, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { useState } from 'react'
import { addDays, dayName, shortDate } from '../plan/dates'
import type { DateText, Plan, Week } from '../plan/types'
import { checkPlan } from '../plan/validate'
import { EditList, ItemForm, subjectNames, type Field, type Values } from './forms'
import { attempt, deleteEntry, saveEntry } from './save'

interface Props {
  db: Firestore
  plan: Plan
}

const byDate = <T extends { date: DateText }>(items: T[]) =>
  [...items].sort((a, b) => a.date.localeCompare(b.date))

const when = (item: { date: DateText; endDate?: DateText }) =>
  item.endDate ? shortDate(item.date, item.endDate) : dayName(item.date)

const TRIP_FIELDS: Field[] = [
  { key: 'title', label: 'Name', type: 'text' },
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'endDate', label: 'Last day, if longer than one day', type: 'date', optional: true },
  { key: 'details', label: 'Details', type: 'area', optional: true },
  { key: 'replacesRegularLessons', label: 'Takes the place of regular lessons', type: 'check' },
]

const OFF_FIELDS: Field[] = [
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'endDate', label: 'Last day, if longer than one day', type: 'date', optional: true },
  { key: 'reason', label: 'Reason', type: 'text', optional: true },
]

export function EditDates({ db, plan }: Props) {
  return (
    <>
      <h1>Trips and days off</h1>
      <h2>Trips and special days</h2>
      <EditList
        noun="trip"
        items={byDate(plan.events)}
        fields={TRIP_FIELDS}
        blank={{ replacesRegularLessons: true }}
        name={(event) => event.title}
        detail={(event) =>
          `${when(event)}${event.replacesRegularLessons ? ' · In place of lessons' : ''}`
        }
        onSave={(id, values) => saveEntry(db, plan, 'events', id, values)}
        onDelete={(id) => deleteEntry(db, 'events', id)}
      />
      <h2>Days off</h2>
      <EditList
        noun="day off"
        items={byDate(plan.daysOff)}
        fields={OFF_FIELDS}
        blank={{}}
        name={(dayOff) => dayOff.reason || 'Day off'}
        detail={when}
        onSave={(id, values) => saveEntry(db, plan, 'daysOff', id, values)}
        onDelete={(id) => deleteEntry(db, 'daysOff', id)}
      />
    </>
  )
}

const LINK_FIELDS: Field[] = [
  { key: 'subject', label: 'Subject', type: 'subject' },
  { key: 'title', label: 'Name', type: 'text' },
  { key: 'url', label: 'Web address (starts with https://)', type: 'text' },
  { key: 'needsGrownUp', label: 'Show “Ask a grown-up”', type: 'check' },
]

export function EditLinks({ db, plan }: Props) {
  const links = [...plan.links].sort(
    (a, b) => a.subject.localeCompare(b.subject) || a.title.localeCompare(b.title),
  )
  return (
    <>
      <h1>Links</h1>
      <EditList
        noun="link"
        items={links}
        fields={LINK_FIELDS}
        blank={{ needsGrownUp: true }}
        subjects={subjectNames(plan)}
        name={(link) => link.title}
        detail={(link) => `${link.subject}${link.needsGrownUp ? ' · Ask a grown-up' : ''}`}
        onSave={(id, values) => saveEntry(db, plan, 'links', id, values)}
        onDelete={(id) => deleteEntry(db, 'links', id)}
      />
    </>
  )
}

const BLOCK_FIELDS: Field[] = [
  { key: 'subject', label: 'Subject', type: 'subject' },
  { key: 'label', label: 'Name (shows when the week has no topic)', type: 'text' },
  { key: 'minutes', label: 'Minutes', type: 'number', min: 1, max: 600 },
  { key: 'weekdays', label: 'Days', type: 'weekdays' },
  { key: 'instruction', label: 'Directions', type: 'area', optional: true },
  { key: 'order', label: 'Place in the day (1 is first)', type: 'number', min: 0, max: 1000, step: 0.5 },
]

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function EditSchedule({ db, plan }: Props) {
  const blocks = [...plan.dailyBlocks].sort((a, b) => a.order - b.order)
  return (
    <>
      <h1>Daily schedule</h1>
      <p>Changes here apply to every week, including days that are over.</p>
      <ul className="edit-list">
        {[1, 2, 3, 4, 5].map((day) => {
          const today = blocks.filter((block) => block.weekdays.includes(day))
          return (
            <li key={day}>
              {DAYS[day]}: {today.length} lessons,{' '}
              {today.reduce((sum, block) => sum + block.minutes, 0)} minutes
            </li>
          )
        })}
      </ul>
      <EditList
        noun="daily lesson"
        items={blocks}
        fields={BLOCK_FIELDS}
        blank={{ minutes: 30, weekdays: [1, 2, 3, 4, 5], order: Math.ceil((blocks.at(-1)?.order ?? 0) + 1) }}
        subjects={subjectNames(plan)}
        name={(block) => (block.label === block.subject ? block.label : `${block.subject}: ${block.label}`)}
        detail={(block) =>
          `${block.minutes} minutes · ${block.weekdays.map((day) => DAYS[day]?.slice(0, 3)).join(', ')}`
        }
        onSave={(id, values) => saveEntry(db, plan, 'dailyBlocks', id, values)}
        onDelete={(id) =>
          plan.dailyBlocks.length > 1
            ? deleteEntry(db, 'dailyBlocks', id)
            : Promise.resolve('The schedule needs at least one lesson.')
        }
      />
    </>
  )
}

export function EditWeeks({ db, plan, today }: Props & { today: DateText }) {
  const weeks = [...plan.weeks].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const [picked, setPicked] = useState(
    () => (weeks.find((week) => week.endDate >= today) ?? weeks.at(-1))?.id ?? 'new',
  )
  const last = weeks.at(-1)
  const week = weeks.find((item) => item.id === picked)
  const start = last ? addDays(last.startDate, 7) : today
  const shown: Omit<Week, 'id'> = week ?? {
    number: weeks.length + 1,
    startDate: start,
    endDate: addDays(start, 4),
    topics: {},
    timesTable: '',
  }

  const topicKeys = [
    ...new Set([...plan.dailyBlocks.map((block) => block.subject), ...Object.keys(shown.topics)]),
  ]
  const label = (key: string) => {
    const block = plan.dailyBlocks.find((item) => item.id === key && item.subject !== key)
    return block ? `${block.subject}: ${block.label}` : key
  }
  const fields: Field[] = [
    { key: 'startDate', label: 'First day', type: 'date' },
    { key: 'endDate', label: 'Last day', type: 'date' },
    ...topicKeys.map(
      (key, index): Field => ({ key: `topic${index}`, label: `${label(key)} topic`, type: 'text', optional: true }),
    ),
    { key: 'timesTable', label: 'Times tables', type: 'text', optional: true },
  ]
  const initial: Values = {
    ...shown,
    ...Object.fromEntries(topicKeys.map((key, index) => [`topic${index}`, shown.topics[key]])),
  }

  function save(values: Values) {
    const topics = Object.fromEntries(
      topicKeys.map((key, index) => [key, values[`topic${index}`]]).filter(([, topic]) => topic),
    )
    const { startDate, endDate, timesTable } = values
    return saveEntry(db, plan, 'weeks', week?.id ?? null, {
      number: shown.number,
      startDate,
      endDate,
      timesTable,
      topics,
    })
  }

  return (
    <>
      <h1>Weekly topics</h1>
      <label className="field">
        Week
        <select value={week ? picked : 'new'} onChange={(e) => setPicked(e.target.value)}>
          {weeks.map((item) => (
            <option key={item.id} value={item.id}>
              Week {item.number}: {shortDate(item.startDate, item.endDate)}
            </option>
          ))}
          <option value="new">Add a new week</option>
        </select>
      </label>
      <ItemForm
        key={week ? picked : `new-${weeks.length}`}
        title={week ? `Week ${week.number}` : 'New week'}
        fields={fields}
        initial={initial}
        onSave={save}
      />
    </>
  )
}

export function EditSettings({ db, plan }: Props) {
  const { settings } = plan
  const fields: Field[] = [
    { key: 'siteTitle', label: 'Site title', type: 'text' },
    { key: 'startDate', label: 'First day of school', type: 'date' },
    { key: 'endDate', label: 'Last day of school', type: 'date' },
    { key: 'total', label: 'Goal: total hours', type: 'number', min: 0, max: 10000 },
    { key: 'core', label: 'Goal: core hours', type: 'number', min: 0, max: 10000 },
    { key: 'atHome', label: 'Goal: hours at home', type: 'number', min: 0, max: 10000 },
  ]
  const subjects = subjectNames(plan)
  const coreFields = subjects.map(
    (name, index): Field => ({ key: `core${index}`, label: `${name} is a core subject`, type: 'check' }),
  )

  async function save(values: Values) {
    const { siteTitle, startDate, endDate, total, core, atHome } = values
    const next = checkPlan({
      ...plan,
      settings: {
        ...settings,
        siteTitle,
        startDate,
        endDate,
        hoursGoals: { total, core, atHome },
        coreSubjects: subjects.filter((_, index) => values[`core${index}`] === true),
      },
    })
    if (!next.plan) return (next.problems[0] ?? 'Please check this.').replace(/^settings: /, '')
    const checked = next.plan.settings
    return attempt(() => setDoc(doc(db, 'settings', 'main'), checked))
  }

  return (
    <>
      <h1>School settings</h1>
      <ItemForm
        title="Dates and goals"
        fields={[...fields, ...coreFields]}
        initial={{
          ...settings,
          ...settings.hoursGoals,
          ...Object.fromEntries(
            subjects.map((name, index) => [`core${index}`, settings.coreSubjects.includes(name)]),
          ),
        }}
        onSave={save}
      />
    </>
  )
}

type Row = Record<string, unknown>
const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const rowsOf = (value: unknown): Row[] => (Array.isArray(value) ? value.filter(isRow) : [])

export function EditBurgerTable({ db, plan }: Props) {
  const table = plan.projects.find((project) => project.id === 'burgerLab')?.content.comparisonTable
  const columns = isRow(table) ? rowsOf(table.columns) : []
  const rows = isRow(table) ? rowsOf(table.rows) : []

  return (
    <>
      <h1>Burger Lab table</h1>
      {columns.length === 0 && <p>The plan does not have a burger table.</p>}
      {rows.map((row, position) => {
        const first = String(columns[0]?.key ?? '')
        return (
          <ItemForm
            key={position}
            title={String(row[first] || `Burger ${position + 1}`)}
            fields={columns.map((column) => ({
              key: String(column.key),
              label: String(column.label ?? column.key),
              type: 'text',
              optional: true,
            }))}
            initial={row}
            onSave={(values) =>
              attempt(() =>
                updateDoc(doc(db, 'projects', 'burgerLab'), {
                  'content.comparisonTable.rows': rows.map((old, index) =>
                    index === position ? { ...old, ...values } : old,
                  ),
                }),
              )
            }
          />
        )
      })}
    </>
  )
}
