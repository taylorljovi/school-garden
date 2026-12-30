import type { Lesson } from '../plan/types'
import { colorFor } from '../plan/subjects'

function Plant({ color }: { color: string | null }) {
  return (
    <svg viewBox="0 0 60 90" className={color ? 'plant plant-open' : 'plant'}>
      <path d="M30 88V40" stroke="var(--science)" strokeWidth="5" strokeLinecap="round" />
      <path d="M30 70C14 70 10 60 9 52c12 0 20 6 21 18Z" fill="var(--science)" />
      <path d="M30 62c1-12 9-18 21-18-1 9-5 18-21 18Z" fill="var(--science)" />
      {color && (
        <g className="bloom">
          {[0, 72, 144, 216, 288].map((turn) => (
            <circle key={turn} cx="30" cy="13" r="10" fill={color} transform={`rotate(${turn} 30 26)`} />
          ))}
          <circle cx="30" cy="26" r="8" fill="var(--flower-center)" />
        </g>
      )}
    </svg>
  )
}

/** One sprout for each lesson. A finished lesson is a flower in its subject's color. */
export function GardenStrip({ lessons, done }: { lessons: Lesson[]; done: ReadonlySet<string> }) {
  const flowers = lessons.filter((lesson) => done.has(lesson.id)).map((lesson) => lesson.subject)
  const label =
    flowers.length > 0 ? `Your garden. Flowers for ${flowers.join(', ')}.` : 'Your garden of sprouts.'
  return (
    <div className="garden-strip" role="img" aria-label={label}>
      {lessons.map((lesson) => (
        <Plant key={lesson.id} color={done.has(lesson.id) ? colorFor(lesson.subject) : null} />
      ))}
    </div>
  )
}
