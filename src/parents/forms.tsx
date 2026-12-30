import { useState, type FormEvent, type ReactNode } from 'react'
import { AREAS } from '../plan/subjects'
import type { Plan } from '../plan/types'
import type { Outcome } from './save'

export interface Field {
  key: string
  label: string
  type: 'text' | 'area' | 'date' | 'number' | 'check' | 'subject' | 'weekdays'
  optional?: boolean
  min?: number
  max?: number
  step?: number
}

export type Values = Record<string, unknown>

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function subjectNames(plan: Plan): string[] {
  const inPlan = [...plan.dailyBlocks, ...plan.customLessons, ...plan.links].map((x) => x.subject)
  return [...new Set([...AREAS.flatMap((area) => area.subjects), ...inPlan])].sort()
}

function readForm(form: HTMLFormElement, fields: Field[]): Values {
  const data = new FormData(form)
  const values: Values = {}
  for (const { key, type } of fields) {
    const text = String(data.get(key) ?? '').trim()
    if (type === 'check') values[key] = data.has(key)
    else if (type === 'weekdays') values[key] = data.getAll(key).map(Number)
    else if (type === 'number') values[key] = Number(text)
    else if (type !== 'date' || text) values[key] = text
  }
  return values
}

function Input({ field, value, subjects }: { field: Field; value: unknown; subjects: string[] }) {
  const { key, type, optional, min, max, step } = field
  const common = { name: key, required: !optional }
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  switch (type) {
    case 'area':
      return <textarea {...common} rows={3} maxLength={3000} defaultValue={text} />
    case 'number':
      return <input {...common} type="number" min={min} max={max} step={step ?? 1} defaultValue={text} />
    case 'date':
      return <input {...common} type="date" defaultValue={text} />
    case 'subject':
      return (
        <select {...common} defaultValue={text}>
          <option value="" disabled>
            Choose one
          </option>
          {[...new Set([...subjects, ...(text ? [text] : [])])].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )
    default:
      return <input {...common} type="text" maxLength={300} defaultValue={text} />
  }
}

interface ItemFormProps {
  title: string
  fields: Field[]
  initial: Values
  subjects?: string[]
  saveLabel?: string
  onSave: (values: Values) => Promise<Outcome>
  onDone?: () => void
  onCancel?: () => void
}

export function ItemForm(props: ItemFormProps) {
  const { title, fields, initial, subjects = [], saveLabel = 'Save', onSave, onDone, onCancel } = props
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('Saving…')
    const problem = await onSave(readForm(event.currentTarget, fields))
    setBusy(false)
    setMessage(problem ?? 'Saved.')
    if (!problem) onDone?.()
  }

  return (
    <form className="card item-form" onSubmit={submit}>
      <h2>{title}</h2>
      {fields.map((field) => {
        const value = initial[field.key]
        if (field.type === 'check') {
          return (
            <label key={field.key} className="check">
              <input type="checkbox" name={field.key} defaultChecked={value === true} />
              {field.label}
            </label>
          )
        }
        if (field.type === 'weekdays') {
          return (
            <fieldset key={field.key}>
              <legend>{field.label}</legend>
              {[1, 2, 3, 4, 5].map((day) => (
                <label key={day} className="check">
                  <input
                    type="checkbox"
                    name={field.key}
                    value={day}
                    defaultChecked={Array.isArray(value) && value.includes(day)}
                  />
                  {WEEKDAYS[day]}
                </label>
              ))}
            </fieldset>
          )
        }
        return (
          <label key={field.key} className="field">
            <span>
              {field.label}
              {field.optional && <span className="hint"> (optional)</span>}
            </span>
            <Input field={field} value={value} subjects={subjects} />
          </label>
        )
      })}
      <div className="button-row">
        <button type="submit" className="button">
          {saveLabel}
        </button>
        {onCancel && (
          <button type="button" className="button button-quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      <p role="status">{message}</p>
    </form>
  )
}

interface EditListProps<T extends { id: string }> {
  /** One thing in this list, such as "trip". */
  noun: string
  items: T[]
  fields: Field[]
  blank: Values
  subjects?: string[]
  name: (item: T) => string
  detail: (item: T) => ReactNode
  onSave: (id: string | null, values: Values) => Promise<Outcome>
  onDelete: (id: string) => Promise<Outcome>
}

/** A list where parents can add, edit and delete. */
export function EditList<T extends { id: string }>(props: EditListProps<T>) {
  const { noun, items, fields, blank, subjects, name, detail, onSave, onDelete } = props
  const [open, setOpen] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  async function remove(item: T) {
    if (!window.confirm(`Delete "${name(item)}"? This can’t be undone.`)) return
    setMessage((await onDelete(item.id)) ?? `Deleted "${name(item)}".`)
  }

  const close = () => setOpen(null)
  const saved = () => {
    setOpen(null)
    setMessage('Saved.')
  }

  return (
    <>
      {open === 'new' ? (
        <ItemForm
          title={`Add a ${noun}`}
          fields={fields}
          initial={blank}
          subjects={subjects}
          onSave={(values) => onSave(null, values)}
          onDone={saved}
          onCancel={close}
        />
      ) : (
        <button type="button" className="button add-button" onClick={() => setOpen('new')}>
          Add a {noun}
        </button>
      )}
      <p role="status">{message}</p>
      <ul className="edit-list">
        {items.map((item) =>
          open === item.id ? (
            <li key={item.id}>
              <ItemForm
                title={`Edit ${name(item)}`}
                fields={fields}
                initial={item as Values}
                subjects={subjects}
                onSave={(values) => onSave(item.id, values)}
                onDone={saved}
                onCancel={close}
              />
            </li>
          ) : (
            <li key={item.id} className="edit-row">
              <div>
                <strong>{name(item)}</strong>
                <br />
                {detail(item)}
              </div>
              <div className="button-row">
                <button type="button" className="button button-quiet" onClick={() => setOpen(item.id)}>
                  Edit<span className="sr-only"> {name(item)}</span>
                </button>
                <button type="button" className="button button-quiet" onClick={() => void remove(item)}>
                  Delete<span className="sr-only"> {name(item)}</span>
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </>
  )
}
