import { describe, expect, it } from 'vitest';
import { enterDigit, createGame, cycleColor, toggleNote } from '../../src/domain/game';
import {
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_BYTES,
  backupFileName,
  createBackup,
  parseBackup,
  type BackupData,
} from '../../src/storage/backup';
import { DEFAULT_SETTINGS, type GameRecord } from '../../src/storage/db';
import { CLASSIC, classicPuzzle } from './fixtures';

const NOW = '2026-11-29T10:00:00.000Z';

function sampleData(): BackupData {
  let game = createGame({ id: 'g1', puzzle: classicPuzzle(), now: NOW });
  game = toggleNote(game, 2, 4, NOW);
  game = enterDigit(game, 2, CLASSIC.solution[2] as 4, NOW);
  const record: GameRecord = {
    id: 'r1',
    difficulty: 'hard',
    result: 'won',
    elapsedMs: 123_456,
    mistakes: 1,
    hintsUsed: 0,
    source: { kind: 'daily', date: '2026-11-28' },
    finishedAt: NOW,
  };
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      locale: 'es',
      mistakeLimit: null,
      accent: 'green',
    },
    savedGames: [game],
    records: [record],
  };
}

const serialise = (data: BackupData) => JSON.stringify(createBackup(data, NOW, '0.1.0'));

// Tests poke at arbitrary JSON paths, so loose typing is intended here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tamper(mutate: (file: Record<string, any>) => void): string {
  const file = JSON.parse(serialise(sampleData()));
  mutate(file);
  return JSON.stringify(file);
}

describe('backup', () => {
  it('round-trips all user data', () => {
    const data = sampleData();
    const result = parseBackup(serialise(data));
    expect(result).toEqual({ ok: true, data });
  });

  it('accepts a backup without a game in progress', () => {
    const data = { ...sampleData(), savedGames: [] };
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
  });

  it('fills settings added after the backup was made with defaults', () => {
    const result = parseBackup(tamper((f) => delete f.data.settings.mistakeLimit));
    expect(result.ok && result.data.settings.mistakeLimit).toBe(3);
    const older = parseBackup(tamper((f) => delete f.data.settings.inputMode));
    expect(older.ok && older.data.settings.inputMode).toBe('cell');
    const noTimer = parseBackup(tamper((f) => delete f.data.settings.showTimer));
    expect(noTimer.ok && noTimer.data.settings.showTimer).toBe(true);
  });

  it('keeps colour marks, defaults them for older games and rejects bad ones', () => {
    const data = sampleData();
    data.savedGames = [cycleColor(data.savedGames[0]!, 5)];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });

    const older = parseBackup(tamper((f) => delete f.data.savedGames[0].colors));
    expect(older.ok && older.data.savedGames[0]?.colors.every((c) => c === 0)).toBe(true);
    expect(parseBackup(tamper((f) => (f.data.savedGames[0].colors[0] = 7))).ok).toBe(false);
  });

  it('keeps hint techniques and drills, defaults them for older data and rejects bad ones', () => {
    const data = sampleData();
    data.records = [{ ...data.records[0]!, hintTechniques: ['xWing', 'hiddenSingle'] }];
    data.savedGames = [
      {
        ...data.savedGames[0]!,
        hintTechniques: ['nakedPair'],
        source: { kind: 'drill', technique: 'nakedPair' },
      },
    ];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });

    const older = parseBackup(tamper((f) => delete f.data.savedGames[0].hintTechniques));
    expect(older.ok && older.data.savedGames[0]?.hintTechniques).toEqual([]);
    expect(parseBackup(tamper((f) => (f.data.records[0].hintTechniques = ['magic']))).ok).toBe(
      false,
    );
    const badDrill = tamper(
      (f) => (f.data.savedGames[0].source = { kind: 'drill', technique: 'guess' }),
    );
    expect(parseBackup(badDrill).ok).toBe(false);
  });

  it('keeps corner notes and the note style, defaulting them for older data', () => {
    const data = sampleData();
    const game = data.savedGames[0]!;
    const corners = game.corners.map((_, i) => (i === 2 ? 0b110 : 0));
    data.savedGames = [{ ...game, corners }];
    data.settings = { ...data.settings, noteStyle: 'cornerCentre' };
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });

    const older = parseBackup(
      tamper((f) => {
        delete f.data.savedGames[0].corners;
        delete f.data.settings.noteStyle;
      }),
    );
    expect(older.ok && older.data.savedGames[0]?.corners.every((c) => c === 0)).toBe(true);
    expect(older.ok && older.data.settings.noteStyle).toBe('grid');
    expect(parseBackup(tamper((f) => (f.data.savedGames[0].corners[0] = 99_999))).ok).toBe(false);
  });

  it('keeps weekly challenges', () => {
    const data = sampleData();
    data.savedGames = [{ ...data.savedGames[0]!, source: { kind: 'weekly', week: '2026-11-30' } }];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
  });

  it('keeps a time to beat on custom games and rejects a bad one', () => {
    const data = sampleData();
    data.savedGames = [{ ...data.savedGames[0]!, source: { kind: 'custom', target: 754_000 } }];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
    const bad = (target: unknown) =>
      tamper((f) => (f.data.savedGames[0].source = { kind: 'custom', target }));
    expect(parseBackup(bad(-1)).ok).toBe(false);
    expect(parseBackup(bad('fast')).ok).toBe(false);
  });

  it('keeps the variant of a diagonal game and of the settings', () => {
    const data = sampleData();
    data.settings = { ...data.settings, variant: 'diagonal' };
    data.savedGames = [
      {
        ...data.savedGames[0]!,
        puzzle: { ...data.savedGames[0]!.puzzle, variant: 'diagonal' },
      },
    ];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
    const bad = tamper((f) => (f.data.savedGames[0].puzzle.variant = 'hexagon'));
    expect(parseBackup(bad).ok).toBe(false);
  });

  it('reads the single game of a version 1 file as a list of one', () => {
    const data = sampleData();
    const v1 = JSON.parse(serialise(data));
    v1.schemaVersion = 1;
    v1.data.currentGame = v1.data.savedGames[0];
    delete v1.data.savedGames;
    expect(parseBackup(JSON.stringify(v1))).toEqual({ ok: true, data });
    v1.data.currentGame = null;
    const empty = parseBackup(JSON.stringify(v1));
    expect(empty.ok && empty.data.savedGames).toEqual([]);
  });

  it('keeps one game per slot, the most recently played', () => {
    const data = sampleData();
    const game = data.savedGames[0]!;
    const daily = { ...game, id: 'g2', source: { kind: 'daily', date: '2026-11-29' } } as const;
    const newer = { ...game, id: 'g3', updatedAt: '2026-11-30T10:00:00.000Z' };
    const result = parseBackup(serialise({ ...data, savedGames: [game, daily, newer] }));
    expect(result.ok && result.data.savedGames.map((g) => g.id)).toEqual(['g3', 'g2']);
  });

  it('keeps a bookmark within the history and rejects one beyond it', () => {
    const data = sampleData();
    data.savedGames = [{ ...data.savedGames[0]!, bookmark: 1 }];
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
    const older = parseBackup(tamper((f) => delete f.data.savedGames[0].bookmark));
    expect(older.ok && older.data.savedGames[0]?.bookmark).toBeNull();
    expect(parseBackup(tamper((f) => (f.data.savedGames[0].bookmark = 99))).ok).toBe(false);
  });

  it('rejects an unknown input mode', () => {
    expect(parseBackup(tamper((f) => (f.data.settings.inputMode = 'swipe'))).ok).toBe(false);
  });

  it('drops unknown fields', () => {
    const result = parseBackup(tamper((f) => (f.data.records[0].extra = '<script>')));
    expect(result.ok && 'extra' in result.data.records[0]!).toBe(false);
  });

  it('names files by date', () => {
    expect(backupFileName(new Date(NOW))).toBe('opendoku-backup-2026-11-29.json');
  });

  it.each([
    ['not JSON', '{oops', 'invalid'],
    ['another app', JSON.stringify({ app: 'other', schemaVersion: 1, data: {} }), 'notOpendoku'],
    ['a newer schema', tamper((f) => (f.schemaVersion = BACKUP_SCHEMA_VERSION + 1)), 'tooNew'],
    ['a huge file', 'x'.repeat(MAX_BACKUP_BYTES + 1), 'tooLarge'],
    ['a bad theme', tamper((f) => (f.data.settings.theme = 'neon')), 'invalid'],
    ['a short grid', tamper((f) => f.data.savedGames[0].values.pop()), 'invalid'],
    ['an out-of-range digit', tamper((f) => (f.data.savedGames[0].values[2] = 12)), 'invalid'],
    ['an overwritten given', tamper((f) => (f.data.savedGames[0].values[0] = 9)), 'invalid'],
    [
      'a solution contradicting givens',
      tamper((f) => (f.data.savedGames[0].puzzle.solution[0] = 9)),
      'invalid',
    ],
    ['an unknown difficulty', tamper((f) => (f.data.records[0].difficulty = 'insane')), 'invalid'],
    ['a bad date', tamper((f) => (f.data.records[0].finishedAt = 'yesterday')), 'invalid'],
    ['a malformed move', tamper((f) => (f.data.savedGames[0].undo[0].before = [])), 'invalid'],
    ['records that are not a list', tamper((f) => (f.data.records = {})), 'invalid'],
  ])('rejects %s', (_, text, error) => {
    expect(parseBackup(text)).toEqual({ ok: false, error });
  });
});
