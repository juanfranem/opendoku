import type { Technique } from '../domain/solver/techniques';

/** The lesson Learn techniques opens and scrolls to (set by "Where I get stuck"), read once. */
export const learnTarget = $state<{ technique: Technique | null }>({ technique: null });
