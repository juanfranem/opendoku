<script lang="ts">
  import { Dumbbell } from '@lucide/svelte';
  import { onMount, tick } from 'svelte';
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
  import { resumeSaved, savedGameIn, session, startDrill } from '../../stores/game.svelte';
  import { learnTarget } from '../../stores/learn.svelte';
  import { generateInWorker } from '../../workers/generator-client';
  import Board from '../components/Board.svelte';
  import Button from '../components/Button.svelte';
  import Card from '../components/Card.svelte';
  import Dialog from '../components/Dialog.svelte';
  import ScreenHeader from '../components/ScreenHeader.svelte';

  type Loaded = { example: TechniqueExample; puzzle: Puzzle };
  /** Examples are generated lazily, when a technique is first opened. */
  let examples: Partial<Record<Technique, Loaded | 'loading' | 'failed'>> = $state.raw({});

  const groups = DIFFICULTIES.map((level) => ({
    level,
    techniques: LEARN_TECHNIQUES.filter((technique) => techniqueLevel(technique) === level),
  })).filter((group) => group.techniques.length > 0);

  /** The lesson to open, when coming from "Where I get stuck" in statistics. */
  const focus = learnTarget.technique;
  learnTarget.technique = null;
  const showFocus = () =>
    focus && document.getElementById(`technique-${focus}`)?.scrollIntoView({ block: 'start' });
  onMount(showFocus);

  /** The technique whose drill would replace an unfinished one (asks first). */
  let replacing: Technique | null = $state(null);
  const savedDrill = $derived(savedGameIn('drill'));

  function drill(technique: Technique): void {
    if (savedDrill) replacing = technique;
    else void startDrill(technique);
  }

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
    // The example makes the lesson taller: bring its start back into view.
    if (technique === focus) {
      await tick();
      showFocus();
    }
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
          <details
            id="technique-{technique}"
            open={technique === focus}
            ontoggle={(event) => event.currentTarget.open && void load(technique)}
          >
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
                  notesCheck={{
                    impossible: eliminationMasks(step),
                    impossibleCorners: [],
                    missing: [],
                  }}
                  onselect={() => {}}
                />
              </div>
              <p class="legend">
                {t(step.colors ? 'learn.legend.colors' : 'learn.legend')}
              </p>
            {/if}
            <Button variant="secondary" disabled={session.loading} onclick={() => drill(technique)}>
              {#snippet icon()}<Dumbbell size={20} />{/snippet}
              {t('learn.drill')}
            </Button>
          </details>
        {/each}
      </Card>
    </section>
  {/each}
</main>

<Dialog
  open={replacing !== null}
  title={t('confirm.slot.title')}
  description={savedDrill?.source.kind === 'drill'
    ? t('confirm.replace.drill', { technique: t(`technique.${savedDrill.source.technique}`) })
    : ''}
  oncancel={() => (replacing = null)}
>
  <Button variant="primary" onclick={() => resumeSaved('drill', { replace: true })}>
    {t('home.continue')}
  </Button>
  <Button
    variant="danger"
    disabled={session.loading}
    onclick={() => {
      const technique = replacing!;
      replacing = null;
      void startDrill(technique);
    }}
  >
    {t('learn.drill.new')}
  </Button>
  <Button variant="text" onclick={() => (replacing = null)}>{t('common.cancel')}</Button>
</Dialog>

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
