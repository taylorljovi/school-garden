/** A calendar day as YYYY-MM-DD text. Never a UTC time, so lessons stay on the right day. */
export type DateText = string

export interface Settings {
  siteTitle: string
  timeZone: string
  startDate: DateText
  endDate: DateText
  hoursGoals: { total: number; core: number; atHome: number }
  /** Subjects that count as core hours. */
  coreSubjects: string[]
}

export interface DailyBlock {
  id: string
  order: number
  subject: string
  label: string
  minutes: number
  /** 0 is Sunday, 1 is Monday … 6 is Saturday. */
  weekdays: number[]
  instruction: string
}

export interface Week {
  id: string
  number: number
  startDate: DateText
  endDate: DateText
  /** Topic for each subject. A daily block's ID also works as a key. */
  topics: Record<string, string>
  timesTable: string
}

export interface DayOff {
  id: string
  date: DateText
  /** The last day, when the break is longer than one day. */
  endDate?: DateText
  reason: string
}

export interface PlanEvent {
  id: string
  date: DateText
  endDate?: DateText
  title: string
  details: string
  replacesRegularLessons: boolean
}

export interface CustomLesson {
  id: string
  date: DateText
  order: number
  subject: string
  title: string
  minutes: number
  instruction: string
  /** Set when this was not finished on an earlier day and shifted here to pick from. */
  carriedFrom?: DateText
}

/** A parent's change to one daily block on one date. */
export interface Override {
  id: string
  date: DateText
  blockId: string
  hidden: boolean
  order?: number
  subject?: string
  title?: string
  minutes?: number
  instruction?: string
}

export interface HelpfulLink {
  id: string
  subject: string
  title: string
  url: string
  needsGrownUp: boolean
}

export interface Project {
  id: 'garden' | 'burgerLab'
  title: string
  /** Extra project content, such as a comparison table. */
  content: Record<string, unknown>
  /** Plant heights the parents typed in. An import never removes these. */
  heights: Record<string, PlantHeight>
}

export interface PlantHeight {
  date: DateText
  plant: string
  inches: number
}

export interface Plan {
  settings: Settings
  dailyBlocks: DailyBlock[]
  weeks: Week[]
  daysOff: DayOff[]
  events: PlanEvent[]
  customLessons: CustomLesson[]
  overrides: Override[]
  links: HelpfulLink[]
  projects: Project[]
}

/** One card on one day. */
export interface Lesson {
  id: string
  order: number
  subject: string
  title: string
  minutes: number
  instruction: string
  source: 'daily' | 'custom'
  carriedFrom?: DateText
}

export interface HoursEntry {
  date: DateText
  subject: string
  minutes: number
  note: string
  core: boolean
  atHome: boolean
}

/** A finished lesson. The lesson's details are kept, so old records outlast plan changes. */
export interface DoneMark {
  date: DateText
  lessonId: string
  subject?: string
  title?: string
  minutes?: number
}
