<script lang="ts">
  import { RotateCcw } from '@lucide/svelte';
  import { replayFrames, type GameState } from '../../domain/game';
  import { t } from '../../i18n/index.svelte';
  import { settings } from '../../stores/settings.svelte';
  import Board from './Board.svelte';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  interface Props {
    /** The finished game whose moves are played back. */
    game: GameState;
    open: boolean;
    onclose: () => void;
  }

  let { game, open, onclose }: Props = $props();

  /** A whole replay lasts about this long, however many moves the game had. */
  const REPLAY_MS = 8000;

  const frames = $derived(replayFrames(game));
  const moves = $derived(frames.length - 1);
  const stepMs = $derived(Math.min(300, Math.max(40, REPLAY_MS / Math.max(moves, 1))));
  let shown = $state(0);
  let run = $state(0);

  // Plays from the first frame each time the dialog opens or "Play again" is pressed.
  $effect(() => {
    if (!open) return;
    void run;
    shown = 0;
    const timer = setInterval(() => {
      if (shown >= moves) clearInterval(timer);
      else shown++;
    }, stepMs);
    return () => clearInterval(timer);
  });
</script>

<Dialog {open} title={t('replay.title')} oncancel={onclose}>
  <div class="board">
    <Board
      game={frames[shown]!}
      noteStyle={settings.noteStyle}
      label={t('replay.board')}
      selected={null}
      highlightPeers={false}
      highlightSame={false}
      onselect={() => {}}
    />
  </div>
  <p class="progress">{t('replay.progress', { move: shown, total: moves })}</p>
  <Button variant="secondary" disabled={shown < moves} onclick={() => run++}>
    {#snippet icon()}<RotateCcw size={20} />{/snippet}
    {t('replay.again')}
  </Button>
  <Button variant="primary" onclick={onclose}>{t('replay.close')}</Button>
</Dialog>

<style>
  .board {
    display: grid;
  }

  .progress {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-secondary);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
</style>
