/** Chapter order. A chapter's index is its place on the timeline: at `beat === 4` Alice's line is centred. */
export const CHAPTERS = ['hero', 'bed', 'mind', 'crush', 'purr', 'desk', 'queue', 'mail', 'doors', 'tower', 'system', 'sleep', 'end'] as const;
export type Chapter = (typeof CHAPTERS)[number];
/** Where the marks on the right lead. */
export const STAGES: Chapter[] = ['bed', 'mind', 'purr', 'desk', 'system', 'sleep', 'end'];
