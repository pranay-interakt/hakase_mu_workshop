/** The shapes the API sends. Everything here is worked out by the API;
 *  the pages only show it. */

/* -- the course, for one student ------------------------------------------------------------- */

export interface QuestionText {
  id: string;
  use: string;
  ask: string;
  units: string;
  hint: string;
}

export interface StepText {
  n: number;
  part: number;
  fn: string;
  params: string[];
  doc: string;
  title: string;
  read: string[];
  formula: string;
  formula_note: string | null;
  code: string;
  question: QuestionText;
}

export interface Volunteer {
  id: number;
  weight: number;
  dose: number;
  samples: [number, number][];
}

export interface Patient { id: string; name: string; about: string; why: string; CL: number; V: number }
export interface Tablet { label: string; ka: number; F: number; about: string }

export interface SimInputs {
  patient: string;
  V: number;
  CL: number;
  F: number;
  ka: number;
  route: "tablet" | "injection";
  tablet: "quick" | "slow";
  dose: number;
  every: number;
  days: number;
}

export interface AnalyseInputs { dose: number; samples: [number, number][] }

export interface Plan { kind: "quick" | "slow"; dose: number; every: number }

export interface InputSet {
  id: string;
  title: string;
  about: string;
  simulate: { CL: number; V: number; F: number; ka: number; route: "tablet" | "injection"; dose: number; every: number; days: number };
  analyse: { from: string; dose: number; samples: [number, number][] };
}

export interface Check { what: string; ours: string; published: string; source: string; url: string }

export interface Course {
  title: string;
  parts: { n: number; title: string; steps: number[] }[];
  steps: StepText[];
  bonus: Record<string, QuestionText>;
  volunteer: Volunteer;
  tool: {
    patients: Patient[];
    tablets: Record<"quick" | "slow", Tablet>;
    intervals: number[];
    range: { low: number; high: number };
    adult: { V: number; CL: number };
    challenge: { name: string; about: string; CL: number; V: number; low: number; high: number;
      dose_min: number; dose_max: number; dose_step: number; times_faster: number };
    checks: Check[];
    checks_note: string;
    input_sets: InputSet[];
  };
}

/* -- a student's work and where they are -------------------------------------------------------- */

export interface Work {
  screen: number;
  code: Record<string, string>;
  solved: Record<string, string>;
  tool: { tab: "simulate" | "analyse"; sim: SimInputs; analyse: AnalyseInputs };
  plan: Plan;
}

export interface AnswerView { line: string; output: string; display: string; units: string; lesson: string }

export interface Status {
  /** The part that was open when this was worked out. */
  part: number;
  done: number[];
  reachable: number[];
  steps: Record<string, { typed: boolean; passed: boolean; answer: AnswerView | null }>;
  bonus: Record<string, AnswerView | null>;
  slices: { rows: { t1: number; t2: number; c1: number; c2: number; area: string }[]; total: number; tail: number; last: number } | null;
  clearance: number | null;
}

export interface TestRun {
  error: string | null;
  results: { call: string; note: string | null; expected: string; got: string; pass: boolean }[];
  passed: boolean;
}

export interface Answer {
  output: string | null;
  error: boolean | null;
  right: boolean;
  message: string | null;
  units?: string;
  lesson?: string;
}

/* -- the tool's results ------------------------------------------------------------------------- */

export interface Out { label: string; value: number | null; units: string; by: string; note?: string }

export interface SimResult {
  sim: SimInputs;
  error: string | null;
  points: [number, number][];
  doses: number[];
  hours: number;
  out: Out[];
  range?: { low: number; high: number };
}

export interface AnalyseResult {
  analyse: AnalyseInputs;
  error: string | null;
  out: Out[];
  samples: [number, number][];
  tail: [number, number][];
  slices: { t1: number; t2: number; c1: number; c2: number; area: number | null }[];
  clearance: number | null;
}

export interface PlanCheck {
  plan: Plan;
  error: string | null;
  percent?: number;
  stars?: number;
  peak?: number;
  lowest?: number;
  points?: [number, number][];
  doses?: number[];
  window?: { from: number; to: number };
  range?: { low: number; high: number };
}

/* -- the live state ------------------------------------------------------------------------------ */

export interface PollView {
  id: string;
  kind: string;
  question: string;
  options: string[];
  mine: number | null;
  revealed: boolean;
  counts?: number[];
  shares?: number[];
  answered?: number;
  correct?: number;
  explain?: string;
}

export interface QuizResults { answered: number; percent: number | null; per_question: (number | null)[] }

export interface QuizView {
  run: "before" | "after";
  questions: { question: string; options: string[] }[];
  revealed: boolean;
  mine: { answers: number[]; score: number } | null;
  correct?: number[];
  results?: QuizResults;
}

export interface BoardRow {
  id: number;
  rank: number;
  name: string;
  kind: "quick" | "slow";
  dose: number;
  every: number;
  percent: number;
  stars: number;
  margin: number;
}

export interface PlanResult extends Plan { percent: number; stars: number; peak: number; lowest: number; margin: number; at: number }

export interface MeView {
  me: { id: number; name: string; volunteer: number; stuck: boolean };
  session: { title: string; part: number; version: number };
  poll: PollView | null;
  quiz: QuizView | null;
  challenge: { open: boolean; revealed: boolean; mine: PlanResult | null; board?: BoardRow[]; rank?: number | null; entries?: number };
}

export interface Joined { token: string; me: { id: number; name: string; volunteer: number }; title: string }

/* -- the instructor --------------------------------------------------------------------------------- */

export interface Admin { id: number; email: string; name: string }

export interface SessionSummary {
  id: number;
  title: string;
  code: string;
  created_at: number;
  joining_open: boolean;
  part: number;
  ended_at: number | null;
  names_on_board: boolean;
  joined: number;
}

export interface RosterRow {
  id: number;
  name: string;
  volunteer: number;
  step: number;
  on_step: number;
  done: number[];
  finished: boolean;
  stuck_since: number | null;
  online: boolean;
  joined_at: number;
  state: "done" | "working" | "stuck";
}

export interface LiveView {
  session: SessionSummary & {
    poll: string | null;
    poll_revealed: boolean;
    quiz: "before" | "after" | null;
    quiz_revealed: boolean;
    challenge_open: boolean;
    challenge_revealed: boolean;
    part_opened_at: number | null;
    open_minutes: number | null;
    version: number;
  };
  counts: { joined: number; online: number; done: number; stuck: number; working: number; built: number };
  shares: { done: number; working: number; stuck: number };
  roster: RosterRow[];
  help: { id: number; name: string; step: number; since: number; waiting: number }[];
  poll: { id: string; counts: number[]; shares: number[]; answered: number; revealed: boolean } | null;
  quizzes: Record<"before" | "after", QuizResults>;
  challenge: { entries: number; board: BoardRow[] };
  clearances: { rows: { volunteer: number; values: number[]; students: number; mid: number }[]; count: number; low: number | null; high: number | null; axis: number };
  now: number;
}

export interface ContentView {
  title: string;
  guide: Record<string, string>;
  parts: { n: number; title: string; poll: string | null; say: string; answers: [string, string][]; steps: { n: number; title: string; fn: string }[] }[];
  polls: Record<string, { part: number; kind: string; question: string; options: string[]; correct: number; explain: string }>;
  quiz: { question: string; options: string[]; correct: number }[];
  challenge: { name: string; about: string; CL: number; low: number; high: number; dose_step: number; times_faster: number };
  adult: { V: number; CL: number };
  range: { low: number; high: number };
  tablets: Record<"quick" | "slow", { label: string }>;
}
