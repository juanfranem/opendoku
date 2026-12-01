/** User-facing data operations: export, import and delete. */
import { backupReminderDue } from '../domain/backup-reminder';
import { backupFileName, createBackup, parseBackup, type ParseResult } from '../storage/backup';
import type { BackupData } from '../storage/backup';
import {
  allRecords,
  deleteAllData,
  deleteAllRecords,
  exportData,
  getMeta,
  replaceAllData,
  setMeta,
} from '../storage/repositories';
import { flushSave, initGameSession } from './game.svelte';
import { initSettings } from './settings.svelte';

// Device-only flags of the backup reminder (in `meta`, so not part of backups).
const LAST_BACKUP_KEY = 'lastBackupAt';
const REMINDER_DISMISSED_KEY = 'backupReminderDismissedAt';

const markBackedUp = (): Promise<void> => setMeta(LAST_BACKUP_KEY, new Date().toISOString());

/** Whether to remind the player to export a backup (see `backupReminderDue`). */
export async function isBackupReminderDue(): Promise<boolean> {
  const finished = (await allRecords()).map((r) => r.finishedAt).sort();
  return backupReminderDue(
    {
      firstGameAt: finished[0] ?? null,
      lastBackupAt: (await getMeta<string>(LAST_BACKUP_KEY)) ?? null,
      dismissedAt: (await getMeta<string>(REMINDER_DISMISSED_KEY)) ?? null,
    },
    new Date(),
  );
}

/** "Not now": the reminder comes back after another reminder period. */
export async function dismissBackupReminder(): Promise<void> {
  await setMeta(REMINDER_DISMISSED_KEY, new Date().toISOString());
}

export async function downloadBackup(): Promise<void> {
  flushSave();
  const file = createBackup(await exportData(), new Date().toISOString(), __APP_VERSION__);
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(new Date());
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await markBackedUp();
}

export async function readBackupFile(file: File): Promise<ParseResult> {
  return parseBackup(await file.text());
}

async function reloadState(): Promise<void> {
  await Promise.all([initSettings(), initGameSession()]);
}

export async function importBackup(data: BackupData): Promise<void> {
  await replaceAllData(data);
  // The imported file is itself a recent backup.
  await markBackedUp();
  await reloadState();
}

export async function resetStatistics(): Promise<void> {
  await deleteAllRecords();
}

export async function deleteEverything(): Promise<void> {
  await deleteAllData();
  await reloadState();
}
