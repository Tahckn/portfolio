export type Locale = 'tr' | 'en';

/** One of the four problems: what people said about it, what the story tells, and what the work page adds. */
export interface Case { tag: string; title: string; body: string; /** What the visitor can do about it, and what is said once it is done. */ fix: string; result: string; work: { name: string; problem: string; done: string; changed: string } }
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
  bed: Scene;
  /** `thoughts` drift through the dark around the four problems. */
  mind: Scene & { thoughts: string[] };
  crush: Scene;
  /** `sound` is what Alice says, for those who watch in silence. */
  purr: { title: string; sound: string; hint: string };
  desk: Scene;
  cases: [Case, Case, Case, Case];
  system: Scene;
  sleep: Scene;
  /** `lit` is said when the visitor reaches the last window. */
  end: { title: string; body: string; write: string; lit: string };
  /** The work page stands apart from the story: its own copy, its own look. */
  work: {
    title: string;
    description: string;
    heading: string;
    intro: string;
    cases: { heading: string; intro: string; problem: string; done: string; changed: string };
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
