/** User-facing data operations: export, import and delete. */
import { backupFileName, createBackup, parseBackup, type ParseResult } from '../storage/backup';
import type { BackupData } from '../storage/backup';
import {
  deleteAllData,
  deleteAllRecords,
  exportData,
  replaceAllData,
} from '../storage/repositories';
import { flushSave, initGameSession } from './game.svelte';
import { initSettings } from './settings.svelte';

export async function downloadBackup(): Promise<void> {
  flushSave();
  const file = createBackup(await exportData(), new Date().toISOString(), __APP_VERSION__);
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(new Date());
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readBackupFile(file: File): Promise<ParseResult> {
  return parseBackup(await file.text());
}

async function reloadState(): Promise<void> {
  await Promise.all([initSettings(), initGameSession()]);
}

export async function importBackup(data: BackupData): Promise<void> {
  await replaceAllData(data);
  await reloadState();
}

export async function resetStatistics(): Promise<void> {
  await deleteAllRecords();
}

export async function deleteEverything(): Promise<void> {
  await deleteAllData();
  await reloadState();
}
