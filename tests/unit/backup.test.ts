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
    currentGame: game,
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
    const data = { ...sampleData(), currentGame: null };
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
    data.currentGame = cycleColor(data.currentGame!, 5);
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });

    const older = parseBackup(tamper((f) => delete f.data.currentGame.colors));
    expect(older.ok && older.data.currentGame?.colors.every((c) => c === 0)).toBe(true);
    expect(parseBackup(tamper((f) => (f.data.currentGame.colors[0] = 7))).ok).toBe(false);
  });

  it('keeps a time to beat on custom games and rejects a bad one', () => {
    const data = sampleData();
    data.currentGame = { ...data.currentGame!, source: { kind: 'custom', target: 754_000 } };
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
    const bad = (target: unknown) =>
      tamper((f) => (f.data.currentGame.source = { kind: 'custom', target }));
    expect(parseBackup(bad(-1)).ok).toBe(false);
    expect(parseBackup(bad('fast')).ok).toBe(false);
  });

  it('keeps the variant of a diagonal game and of the settings', () => {
    const data = sampleData();
    data.settings = { ...data.settings, variant: 'diagonal' };
    data.currentGame = {
      ...data.currentGame!,
      puzzle: { ...data.currentGame!.puzzle, variant: 'diagonal' },
    };
    expect(parseBackup(serialise(data))).toEqual({ ok: true, data });
    const bad = tamper((f) => (f.data.currentGame.puzzle.variant = 'hexagon'));
    expect(parseBackup(bad).ok).toBe(false);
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
    ['a short grid', tamper((f) => f.data.currentGame.values.pop()), 'invalid'],
    ['an out-of-range digit', tamper((f) => (f.data.currentGame.values[2] = 12)), 'invalid'],
    ['an overwritten given', tamper((f) => (f.data.currentGame.values[0] = 9)), 'invalid'],
    [
      'a solution contradicting givens',
      tamper((f) => (f.data.currentGame.puzzle.solution[0] = 9)),
      'invalid',
    ],
    ['an unknown difficulty', tamper((f) => (f.data.records[0].difficulty = 'insane')), 'invalid'],
    ['a bad date', tamper((f) => (f.data.records[0].finishedAt = 'yesterday')), 'invalid'],
    ['a malformed move', tamper((f) => (f.data.currentGame.undo[0].before = [])), 'invalid'],
    ['records that are not a list', tamper((f) => (f.data.records = {})), 'invalid'],
  ])('rejects %s', (_, text, error) => {
    expect(parseBackup(text)).toEqual({ ok: false, error });
  });
});
