// Source of truth for UI strings. Other locales must provide every key (enforced by `Messages`).
export const en = {
  'app.name': 'Opendoku',
  'app.tagline': 'A calm Sudoku, anywhere',
  'app.comingSoon': 'Coming soon',
  'home.play': 'Play',
  'home.continue': 'Continue',
  'home.newGame': 'New game',
  'home.dailyChallenge': 'Daily challenge',
  'home.statistics': 'Statistics',
  'home.settings': 'Settings',
  'difficulty.novice': 'Novice',
  'difficulty.easy': 'Easy',
  'difficulty.medium': 'Medium',
  'difficulty.hard': 'Hard',
  'difficulty.expert': 'Expert',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
