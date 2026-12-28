/** Chapter order. A chapter's index is its place on the timeline: at `beat === 11` Alice's line is centred. */
export const CHAPTERS = ['hero', 'notes', 'pages', 'kit', 'gate', 'under', 'ship', 'rules', 'stuck', 'dream', 'crush', 'purr', 'records', 'board', 'whole', 'end'] as const;
export type Chapter = (typeof CHAPTERS)[number];
/** The chapters in which something gets done, by scrolling or by the visitor's own hand. */
export const ACTS = ['notes', 'pages', 'kit', 'gate', 'under', 'ship', 'rules', 'records', 'board'] as const satisfies readonly Chapter[];
export type Act = (typeof ACTS)[number];
/** Where on the timeline each of them is. */
export const ACT_AT = ACTS.map((a) => CHAPTERS.indexOf(a));
/** Where the marks on the right lead. */
export const STAGES: Chapter[] = ['notes', 'pages', 'gate', 'under', 'ship', 'dream', 'board', 'end'];
