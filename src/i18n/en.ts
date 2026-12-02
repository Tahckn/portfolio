import type { Content } from './types';

export const en: Content = {
  meta: {
    title: 'Taha Çeken — from problem to system',
    description:
      'Full-stack engineer and Tech Lead working across problem analysis, UX/UI and system architecture. I turn operational processes into systems that are secure, scalable and built to last.',
  },
  nav: { work: 'Work', approach: 'Approach', about: 'About', contact: 'Contact', switchTo: 'TR' },
  hero: {
    kicker: 'Taha Çeken — Tech Lead, full-stack engineer',
    titleLines: ['From problem', 'to system.'],
    lede:
      'I find the real problem, design how people will use the answer, and build the architecture that keeps it secure, scalable and running.',
    disciplines: ['Problem analysis', 'UX / UI', 'System architecture', 'Engineering'],
    hud: { place: 'Kayseri, TR', coords: '38.72° N  35.48° E', timeLabel: 'Local', now: 'Tech Lead' },
  },
  approach: {
    heading: 'Approach',
    intro:
      'Most failed software solves the wrong problem well. I work the whole path, so the question asked at the start is still the one answered at the end.',
    steps: [
      {
        name: 'Discover',
        question: 'What is actually broken?',
        body: 'I start with the people doing the work, not the requirements document — the steps, the exceptions, where it stalls.',
      },
      {
        name: 'Analyse',
        question: 'What does the data say?',
        body: 'Measure the current process first, so any solution has something concrete to beat.',
      },
      {
        name: 'Design',
        question: 'What will people do?',
        body: 'Flows, states and words before pixels. The interface asks only for decisions people can actually make.',
      },
      {
        name: 'Architect',
        question: 'What has to hold?',
        body: 'Boundaries, permissions, tenancy and failure modes — the parts that decide whether it scales and stays secure.',
      },
      {
        name: 'Sustain',
        question: 'Will it work in a year?',
        body: 'Standards built into the tooling, decisions written down, monitoring in place — so the system outlives the project.',
      },
    ],
  },
  work: {
    heading: 'Selected work',
    intro: 'Four problems, the lenses each one needed, and what changed.',
    open: 'Read case',
    labels: {
      problem: 'Problem',
      analysis: 'Analysis',
      design: 'Design',
      architecture: 'Architecture',
      outcome: 'Outcome',
    },
    cases: [
      {
        id: 'self-service',
        title: 'Handing complex operations to the customer',
        summary: 'A process everyone said customers couldn’t run — now they run most of it.',
        disciplines: ['Analysis', 'UX / UI', 'Architecture'],
        problem:
          'A core booking process ran entirely through an internal operations team. The shared assumption was that it was too complex for customers to handle themselves.',
        analysis:
          'Mapped every step with the people doing it: which inputs mattered, which decisions needed expertise, and where requests actually got stuck.',
        design:
          'Split the work into decisions a customer can make and rules the system should enforce. The customer portal only asks for the first.',
        architecture:
          'Rules live in the backend and stay in step with the company’s existing systems, so the interface stays simple while the edge cases stay correct.',
        outcome: [{ value: '~¾', label: 'of the operations team’s work moved to customer self-service' }],
      },
      {
        id: 'early-warning',
        title: 'Predicting costly failures before they happen',
        summary: 'Penalties used to be discovered after the fact. Now most are flagged while there’s still time to act.',
        disciplines: ['Analysis', 'Data', 'Backend'],
        problem:
          'Shipments that ended in regulatory penalties were noticed only after the penalty was issued — too late to change anything.',
        analysis: 'Studied a year of historical data to find the signals that showed up before a penalty.',
        design: 'Warnings reach the operations team early and carry their reason, so they get acted on instead of ignored.',
        architecture:
          'A configurable rule engine. Every rule is back-tested on historical data before going live, and kept only if it beats the existing method.',
        outcome: [
          { value: '~90%', label: 'of penalty cases flagged in advance by the strongest rule' },
          { value: '~2 wks', label: 'of lead time on the earliest warnings' },
        ],
      },
      {
        id: 'ai-standards',
        title: 'Scaling AI-assisted development without lowering the bar',
        summary: 'Several times the output, held to the same standards.',
        disciplines: ['Process design', 'Tooling', 'Leadership'],
        problem:
          'AI coding agents made everyone faster, but each agent had its own idea of what good code in our codebase looked like.',
        analysis:
          'Looked at what code review kept catching — naming, structure, permissions, missing UI states. Those were exactly the rules the agents didn’t know.',
        design:
          'A spec-driven workflow from request to merged change: plan, build, verify. Each task is built by one agent and checked by an independent one.',
        architecture:
          'A shared, versioned library of engineering standards that every developer’s AI tools read, plus guardrails on each machine that keep branches, commits and reviews consistent.',
        outcome: [
          { value: '~4×', label: 'monthly delivered changes' },
          { value: '<5%', label: 'of reviewed changes sent back' },
        ],
      },
      {
        id: 'platform',
        title: 'One platform, one design language, one login',
        summary: 'Scattered apps, permissions and logins brought together into a single system.',
        disciplines: ['UX / UI', 'Frontend', 'Security'],
        problem: 'Several separate web apps, each with its own login and its own look, and permission checks spread across services.',
        analysis: 'Compared alternative architectures in a proof of concept before committing to one.',
        design: 'A shared, multi-brand design system used by internal panels, customer portals and partner-branded apps.',
        architecture:
          'One codebase for every web app, single sign-on across them, and one permission model instead of scattered checks — with each major decision written down.',
        outcome: [{ value: '5 → 1', label: 'separate apps brought onto one platform' }],
      },
    ],
  },
  about: {
    heading: 'About',
    paragraphs: [
      'I’m Taha. I care as much about why a process breaks as about how the code behind it is structured. Analysis, interface and architecture are one job to me, not three.',
      'Over the last few years that has meant self-service portals, early-warning systems, design systems, live maps, and the tooling that lets a team ship with AI agents without lowering the bar.',
    ],
    timelineHeading: 'Path so far',
    timeline: [
      {
        period: '2024 — now',
        title: 'Tech Lead · Full-stack',
        place: 'ABC Lojistik, Kayseri',
        note: 'Architecture, engineering standards and AI-assisted development for a multi-tenant SaaS platform.',
        kind: 'work',
      },
      {
        period: '2023 — 2024',
        title: 'Freelance full-stack developer',
        place: 'Remote',
        note: 'E-commerce catalogue with admin panel; company website with content management.',
        kind: 'work',
      },
      {
        period: '2023 — 2024',
        title: 'Front-end developer',
        place: 'Ünlem Bilişim, Kayseri',
        note: 'Responsive apps and shared packages in a monorepo.',
        kind: 'work',
      },
      {
        period: '2021 — 2023',
        title: 'BSc, Management Information Systems',
        place: 'Anadolu University',
        kind: 'education',
      },
      {
        period: '2019 — 2021',
        title: 'Associate degree, Computer Programming',
        place: 'Kayseri University',
        kind: 'education',
      },
    ],
    skills: {
      label: 'Works with',
      value: 'TypeScript, React, Node.js, Python, relational and in-memory databases, message queues, cloud infrastructure, CI/CD, AI-assisted engineering',
    },
  },
  contact: {
    heading: 'Got a process that needs a system?',
    body: 'Or a role, or a problem you can’t quite name yet. Email reaches me fastest.',
    email: 'taha-ceken@hotmail.com',
    links: [
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/taha-ceken' },
      { label: 'GitHub', href: 'https://github.com/Tahckn' },
    ],
  },
  footer: 'Built with Astro and Three.js.',
};
