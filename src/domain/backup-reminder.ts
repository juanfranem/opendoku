/**
 * Backup reminder: a discreet notice when the player has games to lose and has
 * not exported (or imported) a backup for a while.
 */

export const BACKUP_REMINDER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface BackupReminderInput {
  /** When the first recorded game finished; null when there is nothing to lose yet. */
  firstGameAt: string | null;
  /** Last backup exported or imported on this device. */
  lastBackupAt: string | null;
  /** Last time the player chose "Not now". */
  dismissedAt: string | null;
}

/** Whether the reminder is due: 30 days after the latest of first game, last backup and last dismissal. */
export function backupReminderDue(input: BackupReminderInput, now: Date): boolean {
  if (input.firstGameAt === null) return false;
  const since = Math.max(
    ...[input.firstGameAt, input.lastBackupAt, input.dismissedAt]
      .filter((date) => date !== null)
      .map((date) => Date.parse(date)),
  );
  return now.getTime() - since >= BACKUP_REMINDER_DAYS * DAY_MS;
}
