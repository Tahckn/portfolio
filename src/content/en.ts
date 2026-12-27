import type { Content } from './types';

export const en: Content = {
  locale: 'en',
  title: 'Taha Çeken: from scattered work to systems that run',
  description: 'I’m a software tech lead. I turn scattered work into systems that keep running when I’m not there. One sleepless night, four problems and a white cat sitting on my chest.',
  opening: ['It’s 23:50.', 'I should be asleep by now.'],
  loading: 'Loading',
  skip: 'Skip to contact',
  chapters: 'Chapters',
  bar: { work: 'Work', story: 'Story', sound: 'Sound', switchLabel: 'TR', switchTo: 'Türkçe sürüm' },
  stages: [
    { time: '23:50', name: 'Bed' }, { time: '03:12', name: 'Inside my head' }, { time: '03:47', name: 'Alice' }, { time: 'Next day', name: 'The desk' }, { time: 'Weeks later', name: 'The system' }, { time: 'One night', name: 'Sleep' }, { time: '07:30', name: 'Contact' },
  ],
  hero: {
    name: 'Taha Çeken',
    line: 'I’m a software tech lead. I turn scattered work into systems that keep running when I’m not there.',
    sound: 'Watch with sound',
    hint: 'or just scroll, quietly',
  },
  bed: {
    title: 'The day is over. My head isn’t.',
    body: ['I close my eyes. Everything the day left unfinished gets in line.'],
  },
  mind: {
    title: 'First comes one. Then all of them.',
    body: ['A queue that keeps growing. Penalties raining down. A key that fits no door. A building where every floor faces a different way.'],
    thoughts: ['urgent', 'needed it yesterday', 'it was working', 'final_v7_last', 'who approved it?', 'I forgot something', 'not again', 'we won’t make it', 'later', 'why like this?'],
  },
  crush: {
    title: 'I fix one, another falls over.',
    body: ['I run faster. More things fall.'],
  },
  purr: { title: 'The weight on my chest is Alice.', sound: 'prrr… prrr…', hint: 'You can pet her' },
  desk: {
    title: 'On the desk, they shrink.',
    body: ['In my head they were giants. On the desk each one has a size, a beginning and an end.', 'Today I start with one.'],
  },
  cases: [
    {
      tag: 'the phone won’t stop',
      title: '“Customers can’t do this themselves.”',
      body: 'Everyone thinks so, and every step of a booking goes through one desk. We write down each step with the people who do the work. Decisions go to the customer, rules go to the system. Customers now run most of it themselves.',
      work: {
        name: 'Bookings customers run themselves',
        problem: 'Bookings ran entirely through an internal operations team. The shared assumption was that customers could never handle them alone.',
        done: 'I mapped every step with the people doing it, then split the decisions a customer can make from the rules the system should enforce. The portal only asks for the first.',
        changed: 'Customers now run most of the work themselves. The operations team keeps the part that needs expertise.',
      },
    },
    {
      tag: 'same error again',
      title: 'Penalties are always noticed too late.',
      body: 'I rewind: the signs were there all along. I write rules that watch for them and try each one on the past first. Now the warning usually comes before the penalty, and it says why.',
      work: {
        name: 'A warning ahead of the penalty',
        problem: 'Jobs that ended in regulatory penalties were noticed only once the penalty had been issued, when nothing could be changed.',
        done: 'I found the signs that show up before a penalty in past records and built a configurable rule engine. Every rule is tested on historical data before it goes live, and dropped if it is no better than the old way.',
        changed: 'Warnings arrive while there is still time to act and carry their reason, so the team acts on them.',
      },
    },
    {
      tag: 'which system was it?',
      title: 'Every door has its own key.',
      body: 'Every app has its own login, its own look, its own permissions. Before deciding, I try the options side by side. In the end one door is left, and inside, people only enter the rooms they’re allowed into.',
      work: {
        name: 'One platform, one login',
        problem: 'There were several apps, each with its own login and its own look, and permission checks were spread across services.',
        done: 'I compared the options in a small trial before settling on one. Then I brought internal panels, customer portals and partner screens together on a shared design system.',
        changed: 'Sign in once and everywhere you’re allowed to go opens through the same door. Every major decision is written down.',
      },
    },
    {
      tag: 'everyone did it differently',
      title: 'We got faster, and every floor faces its own way.',
      body: 'AI speeds up everyone on the team, but each agent does what it thinks is right. We turn the mistakes we keep catching into shared rules. One builds, another checks. The rules now belong to the whole team.',
      work: {
        name: 'A shared bar while AI speeds us up',
        problem: 'AI agents made everyone faster, but each had its own idea of what good code looked like.',
        done: 'I turned the mistakes reviews kept catching into a shared library of rules. In a flow that runs from request to delivery, one agent does each task and an independent one checks it.',
        changed: 'The team delivers more and the bar has stayed where it was. The rules live in every developer’s tools instead of one person’s head.',
      },
    },
  ],
  system: {
    title: 'Connected, they become a system.',
    body: ['I didn’t solve any of them in one night. I didn’t solve any of them alone.', 'But one no longer knocks over the next.'],
  },
  sleep: {
    title: 'The storm comes back. The phone doesn’t ring.',
    body: ['The lights flicker for a moment, then recover on their own.', 'If nobody lost sleep, I’ve done my job.'],
  },
  end: {
    title: 'One window still has its light on. Is it yours?',
    body: 'Write to me about whatever keeps you up. We’ll start there.',
    write: 'Send an email',
    lit: 'Let’s start there.',
  },
  work: {
    title: 'Work | Taha Çeken',
    description: 'Four problems I solved inside a company, three things you can open and try, and a short CV.',
    heading: 'Work',
    intro: 'The real versions of the four problems in the story, three things you can open and try, and a short CV.',
    cases: { heading: 'Inside the company', intro: 'The four problems I put on the desk in the story.', problem: 'The problem', done: 'What I did', changed: 'What changed' },
    own: { heading: 'Open and try', intro: 'Three pieces, three dark rooms. You hold the light.' },
    cv: {
      heading: 'Short CV',
      intro: 'I care as much about why a process breaks as about how the code behind it is built. Analysis, interface and architecture are one job to me.',
      steps: [
        { when: 'Since 2024', what: 'Tech Lead, full-stack', where: 'ABC Lojistik, Kayseri', note: 'Architecture, engineering standards and AI-assisted development on a multi-tenant platform.' },
        { when: '2023–2024', what: 'Freelance full-stack developer', where: 'Remote', note: 'E-commerce catalogue with an admin panel, company website with content management.' },
        { when: '2023–2024', what: 'Front-end developer', where: 'Ünlem Bilişim, Kayseri', note: 'Responsive apps and shared packages in a monorepo.' },
        { when: '2021–2023', what: 'BSc, Management Information Systems', where: 'Anadolu University' },
        { when: '2019–2021', what: 'Associate degree, Computer Programming', where: 'Kayseri University' },
      ],
      toolsLabel: 'Works with',
      tools: 'TypeScript, React, Node.js, Python, relational and in-memory databases, message queues, cloud infrastructure, CI/CD, AI-assisted engineering',
    },
    studio: {
      line: 'A game studio’s site.',
      body: 'I built the studio’s site and the panel where the team manages its games and news. It runs on Vue and Supabase.',
      alt: 'The KFA Entertainment site: a purple character hanging by a line, lighting up a dark forest',
      links: [{ label: 'Open the site', href: 'https://kfaentertainment.com' }],
    },
    party: {
      line: 'One link for movie night.',
      body: 'Everyone opens their own copy of the film, and one link keeps them in step. No account to create, no network to set up. Open source, written in Rust with Tauri.',
      pause: 'Pause', play: 'Play', pauseBoth: 'Pause both screens', playBoth: 'Play both screens', you: 'You', friend: 'Your friend',
      links: [{ label: 'Open on GitHub', href: 'https://github.com/Tahckn/syncparty' }, { label: 'Download', href: 'https://github.com/Tahckn/syncparty/releases/latest' }],
    },
    city: {
      name: 'The sleepless night',
      line: 'This very site.',
      body: 'The room, the mountain, the cat, the nightmare and the sounds are all generated by code, with no model, texture or audio files. Written with Three.js and WebGPU.',
      alt: 'Someone working at a desk in the morning light, small models in front of them, a white cat asleep on the sill and snowy Mount Erciyes behind',
      links: [{ label: 'Read the code', href: 'https://github.com/Tahckn/portfolio' }],
    },
    more: 'Got something in mind?',
  },
};
