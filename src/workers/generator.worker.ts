/// <reference lib="webworker" />
import { generate } from '../domain/generator';
import type { GenerateRequest, GenerateResponse } from './protocol';

self.onmessage = (event: MessageEvent<GenerateRequest>) => {
  const { id, difficulty, seed, variant } = event.data;
  let response: GenerateResponse;
  try {
    response = { id, puzzle: generate(difficulty, seed, variant) };
  } catch (error) {
    response = { id, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
