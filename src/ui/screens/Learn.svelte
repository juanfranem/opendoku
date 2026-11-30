<script lang="ts">
  import { DIFFICULTIES } from '../../domain/difficulty';
  import type { Puzzle } from '../../domain/generator';
  import {
    LEARN_TECHNIQUES,
    eliminationMasks,
    exampleGame,
    exampleSeed,
    findExample,
    stepDigit,
    techniqueLevel,
    type TechniqueExample,
  } from '../../domain/learn';
  import type { Technique } from '../../domain/solver/techniques';
  import { t, tCount } from '../../i18n/index.svelte';
  import { goBack } from '../../router.svelte';
  import { generateInWorker } from '../../workers/generator-client';
  import Board from '../components/Board.svelte';
  import Card from '../components/Card.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';

  type Loaded = { example: TechniqueExample; puzzle: Puzzle };
  /** Examples are generated lazily, when a technique is first opened. */
  let examples: Partial<Record<Technique, Loaded | 'loading' | 'failed'>> = $state.raw({});

  const groups = DIFFICULTIES.map((level) => ({
    level,
    techniques: LEARN_TECHNIQUES.filter((technique) => techniqueLevel(technique) === level),
  })).filter((group) => group.techniques.length > 0);

  async function load(technique: Technique): Promise<void> {
    if (examples[technique]) return;
    examples = { ...examples, [technique]: 'loading' };
    let result: Loaded | 'failed' = 'failed';
    try {
      const puzzle = await generateInWorker(techniqueLevel(technique), exampleSeed(technique));
      const example = findExample(puzzle.givens, technique);
      if (example) result = { example, puzzle };
    } catch {
      // Shown as "could not be prepared".
    }
    examples = { ...examples, [technique]: result };
  }

  function resultText({ step }: TechniqueExample): string {
    const placement = step.placements[0];
    if (placement) return t('learn.result.place', { digit: placement.digit });
    const digit = stepDigit(step);
    const count = step.eliminations.length;
    return digit === null
      ? tCount('learn.result.remove', count)
      : tCount('learn.result.removeDigit', new Set(step.eliminations.map((e) => e.cell)).size, {
          digit,
        });
  }
</script>

<main class="screen">
  <ScreenHeader title={t('learn.title')} onback={() => goBack()} />
  <p class="intro">{t('learn.intro')}</p>

  {#each groups as group (group.level)}
    <section aria-labelledby="level-{group.level}">
      <h2 id="level-{group.level}">{t(`difficulty.${group.level}`)}</h2>
      <Card>
        {#each group.techniques as technique (technique)}
          {@const loaded = examples[technique]}
          <details ontoggle={(event) => event.currentTarget.open && void load(technique)}>
            <summary><span class="name">{t(`technique.${technique}`)}</span></summary>
            <p>{t(`learn.${technique}`)}</p>
            {#if loaded === 'loading' || loaded === undefined}
              <p class="status" role="status">{t('learn.loading')}</p>
            {:else if loaded === 'failed'}
              <p class="status" role="status">{t('learn.failed')}</p>
            {:else}
              {@const { step } = loaded.example}
              <p class="result">{resultText(loaded.example)}</p>
              <div class="example">
                <Board
                  game={exampleGame(loaded.example, loaded.puzzle)}
                  label={t('learn.exampleBoard', { technique: t(`technique.${technique}`) })}
                  selected={step.placements[0]?.cell ?? null}
                  highlightPeers={false}
                  sameDigit={stepDigit(step)}
                  area={step.colors ? null : step.pattern}
                  notesCheck={{ impossible: eliminationMasks(step), missing: [] }}
                  onselect={() => {}}
                />
              </div>
              <p class="legend">
                {t(step.colors ? 'learn.legend.colors' : 'learn.legend')}
              </p>
            {/if}
          </details>
        {/each}
      </Card>
    </section>
  {/each}
</main>

<style>
  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    width: min(100%, 40rem);
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-8);
  }

  .intro,
  .legend,
  .status {
    margin: 0;
    color: var(--color-text-secondary);
  }

  h2 {
    margin: 0 0 var(--space-3);
    font-size: var(--text-section);
  }

  details + details {
    border-top: 1px solid var(--color-border);
    padding-top: var(--space-3);
  }

  details[open] {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  details p {
    margin: 0;
  }

  summary {
    display: flex;
    align-items: center;
    min-height: var(--target-min);
    font-weight: 600;
    cursor: pointer;
  }

  /* Technique names are lower case for use mid-sentence. */
  .name {
    display: inline-block;
  }

  .name::first-letter {
    text-transform: uppercase;
  }

  .result {
    font-weight: 500;
  }

  .example {
    width: min(100%, 24rem);
    align-self: center;
  }

  .legend {
    font-size: var(--text-secondary);
  }
</style>
