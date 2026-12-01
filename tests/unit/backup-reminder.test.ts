import { describe, expect, it } from 'vitest';
import { backupReminderDue } from '../../src/domain/backup-reminder';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const DAYS_AGO = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const none = { firstGameAt: null, lastBackupAt: null, dismissedAt: null };

describe('backup reminder', () => {
  it('stays quiet while there are no finished games', () => {
    expect(backupReminderDue(none, NOW)).toBe(false);
  });

  it('is due 30 days after the first game when no backup was ever made', () => {
    expect(backupReminderDue({ ...none, firstGameAt: DAYS_AGO(29) }, NOW)).toBe(false);
    expect(backupReminderDue({ ...none, firstGameAt: DAYS_AGO(30) }, NOW)).toBe(true);
  });

  it('counts from the latest backup or dismissal', () => {
    const old = { ...none, firstGameAt: DAYS_AGO(100) };
    expect(backupReminderDue({ ...old, lastBackupAt: DAYS_AGO(10) }, NOW)).toBe(false);
    expect(backupReminderDue({ ...old, lastBackupAt: DAYS_AGO(40) }, NOW)).toBe(true);
    expect(
      backupReminderDue({ ...old, lastBackupAt: DAYS_AGO(40), dismissedAt: DAYS_AGO(5) }, NOW),
    ).toBe(false);
  });
});
