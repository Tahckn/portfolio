import type { Act } from '../world/chapters';
import type { Icon } from './icons';

export type Locale = 'tr' | 'en';

/** How a piece of work is told on the work page. `found` is what looking into it showed; `mine` is his share of a team's work; `tech` is for those who ask. */
export interface Account { name: string; problem: string; found?: string; done: string; changed: string; mine?: string; tech: string }
/** A chapter in which something gets done: what it was about, what the visitor can do about it, and what came of it. */
export interface Deed { tag?: string; /** The road that led here: when, where, and as what. */ path?: Stop[]; title: string; body: string; fix: string; result: string; /** For those who can read them: what it is made with. An arrow stands between what was and what is. */ made?: (Icon | '→')[] }
/** A piece of work on the work page, with the sentence people used to say about it. */
export interface Work { tag: string; work: Account }
/** A stop on the way: a year, a place, and what he did there. */
export interface Stop { when: string; where: string; what: string }
export interface Step { when: string; what: string; where: string; note?: string }
export interface Link { label: string; href: string }

interface Scene { title: string; body: string[] }

export interface Content {
  locale: Locale;
  title: string;
  description: string;
  /** Typed on the black screen while the world loads. */
  opening: [string, string];
  loading: string;
  skip: string;
  chapters: string;
  bar: { work: string; story: string; sound: string; switchLabel: string; switchTo: string };
  /** Marks on the right: when, and what. */
  stages: { time: string; name: string }[];
  hero: { name: string; line: string; sound: string; hint: string };
  acts: Record<Act, Deed>;
  /** Heads the row of icons for screen readers. */
  madeWith: string;
  /** The colours the slab can wear: name, tone, brighter tone. */
  colours: [name: string, tone: string, lit: string][];
  stuck: Scene;
  /** `thoughts` drift through the dark; the first four are the loudest. */
  dream: Scene & { thoughts: string[] };
  /** `sound` is what Alice says, for those who watch in silence. */
  purr: { title: string; line: string; sound: string; hint: string };
  whole: Scene;
  /** The few words written on things. */
  signs: { staff: string; customers: string; papers: string; vehicle: string; /** The floors of the tower, from the ground up. */ steps: string[]; /** Over what stands behind the slab. */ outside: string[] };
  /** What people said, four for each thing that gets built; the last of each four lies on top. */
  notes: string[][];
  /** What turns out to be written across the back of all of them, line by line. */
  cause: string[];
  /** The visitor's own note: `hint` stands on the empty sheet, `lit` is said when it has arrived, `subject` heads the mail. */
  end: { title: string; body: string; label: string; hint: string; send: string; lit: string; subject: string; write: string };
  /** The work page stands apart from the story: its own copy, its own look. */
  work: {
    title: string;
    description: string;
    heading: string;
    intro: string;
    /** Where he has been, on one line. */
    path: Stop[];
    cases: { heading: string; intro: string; labels: Record<Exclude<keyof Account, 'name' | 'changed'>, string>; list: Work[] };
    own: { heading: string; intro: string };
    cv: { heading: string; steps: Step[]; toolsLabel: string; tools: string };
    studio: { line: string; body: string; alt: string; links: Link[] };
    party: { line: string; body: string; pause: string; play: string; pauseBoth: string; playBoth: string; you: string; friend: string; links: Link[] };
    city: { name: string; line: string; body: string; alt: string; links: Link[] };
    more: string;
  };
}

export const EMAIL = 'taha-ceken@hotmail.com';
export const PROFILES: Link[] = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/taha-ceken' },
  { label: 'GitHub', href: 'https://github.com/Tahckn' },
];
