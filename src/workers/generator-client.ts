import type { Variant } from '../domain/board';
import type { Difficulty } from '../domain/difficulty';
import type { Puzzle } from '../domain/generator';
import type { GenerateRequest, GenerateResponse } from './protocol';

interface Pending {
  resolve: (puzzle: Puzzle) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<GenerateResponse>) => {
    const entry = pending.get(event.data.id);
    if (!entry) return;
    pending.delete(event.data.id);
    if ('puzzle' in event.data) entry.resolve(event.data.puzzle);
    else entry.reject(new Error(event.data.error));
  };
  worker.onerror = (event) => {
    const error = new Error(event.message || 'Puzzle generator crashed');
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** Generates a puzzle off the main thread. Requests are processed in order. */
export function generateInWorker(
  difficulty: Difficulty,
  seed: string,
  variant: Variant = 'classic',
): Promise<Puzzle> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: GenerateRequest = { id, difficulty, seed, variant };
    getWorker().postMessage(request);
  });
}
