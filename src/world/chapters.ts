/** Chapter order. A chapter's index is its place on the timeline: at `beat === 12` Alice's line is centred. */
export const CHAPTERS = ['hero', 'notes', 'root', 'pages', 'kit', 'gate', 'under', 'link', 'ship', 'rules', 'stuck', 'dream', 'purr', 'records', 'board', 'whole', 'end'] as const;
export type Chapter = (typeof CHAPTERS)[number];
/** The chapters in which something gets done, by scrolling or by the visitor's own hand. */
export const ACTS = ['notes', 'root', 'pages', 'kit', 'gate', 'under', 'link', 'ship', 'rules', 'records', 'board'] as const satisfies readonly Chapter[];
export type Act = (typeof ACTS)[number];
/** Where on the timeline each of them is. */
export const ACT_AT = ACTS.map((a) => CHAPTERS.indexOf(a));
/** Where the marks on the right lead. */
export const STAGES: Chapter[] = ['notes', 'root', 'pages', 'gate', 'under', 'link', 'ship', 'board', 'end'];
/** Whose notes are whose: each group on the board goes into one of these, in this order. */
export const GROUPS: Act[] = ['pages', 'kit', 'gate', 'under', 'link', 'ship', 'rules', 'board'];
