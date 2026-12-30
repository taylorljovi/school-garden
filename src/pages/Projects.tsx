import type { Member } from '../live/useDayRecords'
import { isDateText, shortDate } from '../plan/dates'
import type { DateText, Plan } from '../plan/types'
import { PlantHeights } from './PlantHeights'
import { ReadButton } from './ReadButton'

// Project content is free-form, so each piece is checked before it is shown.
type Content = Record<string, unknown>
const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(text).filter(Boolean) : []
const isGroup = (value: unknown): value is Content =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const groups = (value: unknown): Content[] => (Array.isArray(value) ? value.filter(isGroup) : [])
const range = (value: unknown): string => {
  if (!isGroup(value) || !isDateText(value.startDate)) return ''
  return shortDate(value.startDate, isDateText(value.endDate) ? value.endDate : value.startDate)
}

function TextCard({ title, children }: { title: string; children: string }) {
  if (!children) return null
  return (
    <section className="card">
      <h2>{title}</h2>
      <p>{children}</p>
      <ReadButton about={title} text={`${title}. ${children}`} />
    </section>
  )
}

function StepsCard({ title, steps }: { title: string; steps: string[] }) {
  if (steps.length === 0) return null
  return (
    <section className="card">
      <h2>{title}</h2>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <ReadButton about={title} text={`${title}. ${steps.join('. ')}`} />
    </section>
  )
}

function GrownUpNotes({ member, notes }: { member: Member; notes: string[] }) {
  const shown = notes.filter(Boolean)
  if (member.role !== 'parent' || shown.length === 0) return null
  return (
    <section className="card">
      <h2>For parents only</h2>
      {shown.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </section>
  )
}

export function Garden({ plan, today, member }: { plan: Plan; today: DateText; member: Member }) {
  const project = plan.projects.find((item) => item.id === 'garden')
  if (!project) return <p>The garden plan is not here yet.</p>
  const { content } = project
  const plants = groups(content.plants).filter((plant) => text(plant.plant))

  return (
    <>
      <TextCard title={project.title}>{text(content.overview)}</TextCard>
      <PlantHeights
        heights={Object.values(project.heights)}
        plantNames={plants.map((plant) => text(plant.plant))}
        today={today}
        member={member}
      />
      {plants.length > 0 && (
        <section className="stack-wide">
          <h2>My plants</h2>
          <ul className="card-list">
            {plants.map((plant) => {
              const indoors = range(plant.startIndoors)
              const outside = range(plant.moveOutside)
              return (
                <li key={text(plant.plant)} className="card">
                  <h3>{text(plant.plant)}</h3>
                  {indoors && <p>Start inside: {indoors}</p>}
                  {outside && <p>Move outside: {outside}</p>}
                  {text(plant.suggestedHome) && <p>Home: {text(plant.suggestedHome)}</p>}
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {groups(content.jobs).length > 0 && (
        <section className="stack-wide">
          <h2>Garden jobs</h2>
          <ul className="card-list">
            {groups(content.jobs).map((job, index) => (
              <li key={index} className="card">
                <h3>{text(job.when)}</h3>
                <p>{text(job.task)}</p>
                <ReadButton about={text(job.when)} text={`${text(job.when)}. ${text(job.task)}`} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <StepsCard title="Be a plant scientist" steps={texts(content.investigationCard)} />
      <TextCard title="Final project">{text(content.finalProject)}</TextCard>
      <TextCard title="Stay safe">{text(content.safety)}</TextCard>
      <GrownUpNotes member={member} notes={[text(content.dateNote), text(content.parentNote)]} />
    </>
  )
}

export function BurgerLab({ plan, member }: { plan: Plan; member: Member }) {
  const project = plan.projects.find((item) => item.id === 'burgerLab')
  if (!project) return <p>The Burger Lab is not here yet.</p>
  const { content } = project
  const table = isGroup(content.comparisonTable) ? content.comparisonTable : {}
  const columns = groups(table.columns).filter((column) => text(column.key))
  const rows = groups(table.rows)
  const connections = isGroup(content.connections) ? Object.entries(content.connections) : []
  const cell = (value: unknown) => (typeof value === 'number' ? String(value) : text(value))

  return (
    <>
      <TextCard title="Big question">{text(content.question)}</TextCard>
      {range(content) && <p>{range(content)}</p>}
      <StepsCard title="Steps" steps={texts(content.steps)} />
      {columns.length > 0 && (
        <section className="card">
          <h2>Compare the burgers</h2>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Burger table">
            <table>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={text(column.key)} scope="col">
                      {text(column.label) || text(column.key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    {columns.map((column, position) => {
                      const value = cell(row[text(column.key)])
                      return position === 0 ? (
                        <th key={position} scope="row">
                          {value}
                        </th>
                      ) : (
                        <td key={position}>{value}</td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {connections.map(([subject, idea]) => (
        <TextCard key={subject} title={subject}>
          {text(idea)}
        </TextCard>
      ))}
      <TextCard title="Stay safe">{text(content.safety)}</TextCard>
      <GrownUpNotes
        member={member}
        notes={[text(content.parentNote), text(content.grassFedNote)]}
      />
    </>
  )
}
