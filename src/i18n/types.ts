export type Locale = 'en' | 'tr';

export interface Metric {
  value: string;
  label: string;
}

export interface CaseStudy {
  id: string;
  title: string;
  summary: string;
  disciplines: string[];
  problem: string;
  analysis: string;
  design: string;
  architecture: string;
  outcome: Metric[];
}

export interface TimelineEntry {
  period: string;
  title: string;
  place: string;
  note?: string;
  kind: 'work' | 'education';
}

export interface Content {
  meta: { title: string; description: string };
  nav: { work: string; approach: string; about: string; contact: string; switchTo: string };
  hero: {
    kicker: string;
    titleLines: string[];
    lede: string;
    disciplines: string[];
    hud: { place: string; coords: string; timeLabel: string; now: string };
  };
  approach: {
    heading: string;
    intro: string;
    steps: { name: string; question: string; body: string }[];
  };
  work: {
    heading: string;
    intro: string;
    open: string;
    labels: { problem: string; analysis: string; design: string; architecture: string; outcome: string };
    cases: CaseStudy[];
  };
  about: {
    heading: string;
    paragraphs: string[];
    timelineHeading: string;
    timeline: TimelineEntry[];
    skills: { label: string; value: string };
  };
  contact: { heading: string; body: string; email: string; links: { label: string; href: string }[] };
  footer: string;
}
