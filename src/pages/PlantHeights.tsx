import { deleteField, doc, FieldPath, updateDoc } from 'firebase/firestore'
import { useState, type FormEvent } from 'react'
import type { Member } from '../live/useDayRecords'
import { addDays, isDateText, shortDate } from '../plan/dates'
import type { DateText, PlantHeight } from '../plan/types'

interface Props {
  heights: PlantHeight[]
  plantNames: string[]
  today: DateText
  member: Member
}

const heightKey = ({ date, plant }: { date: DateText; plant: string }) =>
  `${date}_${plant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export function PlantHeights({ heights, plantNames, today, member }: Props) {
  const names = [...new Set([...plantNames, ...heights.map((h) => h.plant)])]
  const [picked, setPicked] = useState('')
  const [message, setMessage] = useState('')
  const plant = picked || heights.at(-1)?.plant || names[0] || ''
  const shown = heights
    .filter((height) => height.plant === plant)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (names.length === 0) return null

  async function change(key: string, value: PlantHeight | null, success: string) {
    setMessage('Saving…')
    try {
      await updateDoc(
        doc(member.db, 'projects', 'garden'),
        new FieldPath('heights', key),
        value ?? deleteField(),
      )
      setMessage(success)
    } catch {
      setMessage('That did not save. Check the internet, then try again.')
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const date = form.get('date')
    const inches = Number(form.get('inches'))
    if (!isDateText(date) || !(inches >= 0 && inches <= 200)) {
      return setMessage('Please check the date and the height.')
    }
    event.currentTarget.reset()
    void change(heightKey({ date, plant }), { date, plant, inches }, 'Saved!')
  }

  return (
    <section className="card">
      <h2>How tall is it?</h2>
      <label className="field">
        Plant
        <select value={plant} onChange={(e) => setPicked(e.target.value)}>
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {shown.length === 0 ? (
        <p>No heights yet. Measure your plant!</p>
      ) : (
        <>
          <HeightGraph heights={shown} />
          <ul className="height-list">
            {shown.map((height) => (
              <li key={height.date}>
                {shortDate(height.date)}: <strong>{height.inches} in</strong>
                {member.role === 'parent' && (
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => void change(heightKey(height), null, 'Removed.')}
                  >
                    Remove<span className="sr-only"> {shortDate(height.date)}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {member.role === 'parent' ? (
        <form className="button-row" onSubmit={add}>
          <label className="field">
            Date
            <input type="date" name="date" defaultValue={today} required />
          </label>
          <label className="field">
            Inches
            <input type="number" name="inches" min="0" max="200" step="0.25" inputMode="decimal" required />
          </label>
          <button type="submit" className="button">
            Add height
          </button>
        </form>
      ) : (
        <p>Measure, then ask a grown-up to type it in.</p>
      )}
      <p role="status">{message}</p>
    </section>
  )
}

const WIDTH = 600
const HEIGHT = 300
const EDGE = { left: 60, right: 40, top: 40, bottom: 45 }

/** Whole-number steps that leave room above the tallest plant. */
function axisSteps(tallest: number): number[] {
  const step = [1, 2, 5, 10, 20, 50].find((size) => tallest / size <= 4) ?? 100
  const count = Math.max(1, Math.ceil(tallest / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

function daysBetween(start: DateText, end: DateText): number {
  let days = 0
  for (let date = start; date < end; date = addDays(date, 1)) days += 1
  return days
}

/** One plant, one line. The list under the graph gives the same numbers as text. */
function HeightGraph({ heights }: { heights: PlantHeight[] }) {
  const first = heights[0]
  const last = heights.at(-1)
  if (!first || !last) return null

  const steps = axisSteps(Math.max(...heights.map((h) => h.inches)))
  const top = steps.at(-1) ?? 1
  const span = daysBetween(first.date, last.date)
  const x = (date: DateText) =>
    span === 0
      ? WIDTH / 2
      : EDGE.left + (daysBetween(first.date, date) / span) * (WIDTH - EDGE.left - EDGE.right)
  const y = (inches: number) =>
    HEIGHT - EDGE.bottom - (inches / top) * (HEIGHT - EDGE.top - EDGE.bottom)
  const line = heights.map((h) => `${x(h.date)},${y(h.inches)}`).join(' ')

  return (
    <svg
      className="height-graph"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${first.plant} height in inches. The numbers are listed next.`}
    >
      {steps.map((step) => (
        <g key={step}>
          <line x1={EDGE.left} x2={WIDTH - EDGE.right} y1={y(step)} y2={y(step)} className="grid-line" />
          <text x={EDGE.left - 12} y={y(step) + 7} textAnchor="end">
            {step}
          </text>
        </g>
      ))}
      <text x={EDGE.left - 12} y={18} textAnchor="start">
        inches
      </text>
      {span > 0 && (
        <text x={x(first.date)} y={HEIGHT - 10} textAnchor="middle">
          {shortDate(first.date)}
        </text>
      )}
      <text x={x(last.date)} y={HEIGHT - 10} textAnchor="middle">
        {shortDate(last.date)}
      </text>
      <polyline points={line} className="height-line" />
      {heights.map((h) => (
        <circle key={h.date} cx={x(h.date)} cy={y(h.inches)} r="7" className="height-dot">
          <title>{`${shortDate(h.date)}: ${h.inches} inches`}</title>
        </circle>
      ))}
    </svg>
  )
}
