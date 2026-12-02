<script lang="ts">
  import { boxEndsBelow, boxEndsRight, digitsOf, geometryOf, hasDigit } from '../../domain/board';
  import { isMistake, type GameState, type NotesCheck } from '../../domain/game';
  import { t } from '../../i18n/index.svelte';
  import type { NoteStyle } from '../../storage/db';

  interface Props {
    game: GameState;
    selected: number | null;
    /** Cells selected together (two or more), shown and announced as selected. */
    group?: readonly number[];
    hidden?: boolean;
    highlightPeers?: boolean;
    highlightSame?: boolean;
    /** Mark wrong values (off while playing with on-completion validation). */
    showMistakes?: boolean;
    /** Digit to highlight instead of the selected cell's value (picked in "number first" mode). */
    sameDigit?: number | null;
    /** Cells to point at (the "where to look" step of a step-by-step hint). */
    area?: readonly number[] | null;
    /** Note problems found by "Check notes". */
    notesCheck?: NotesCheck | null;
    /** Accessible name of the grid (default: the game board). */
    label?: string;
    /** Notes in a 3 × 3 grid, or as corner and centre notes (D-026). */
    noteStyle?: NoteStyle;
    onselect: (cell: number) => void;
    /** Pressing and dragging across cells selects them all; omitted, the board selects one cell. */
    onselectgroup?: (cells: number[]) => void;
  }

  let {
    game,
    selected,
    group = [],
    hidden = false,
    highlightPeers = true,
    highlightSame = true,
    showMistakes = true,
    sameDigit = null,
    area = null,
    notesCheck = null,
    label: boardLabel = t('game.board'),
    noteStyle = 'grid',
    onselect,
    onselectgroup,
  }: Props = $props();
  let board: HTMLDivElement | undefined = $state();
  /** Size, boxes and diagonals of this puzzle's board (9 × 9, or 6 × 6). */
  const geometry = $derived(geometryOf(game.puzzle));

  const selectedValue = $derived(
    !highlightSame ? 0 : (sameDigit ?? (selected === null ? 0 : game.values[selected]!)),
  );
  const grouped = $derived(new Set(group));
  const isSelected = (cell: number) => cell === selected || grouped.has(cell);
  const peers = $derived(
    // Several selected cells have no single row, column and box to highlight.
    selected === null || !highlightPeers || group.length > 0
      ? new Set<number>()
      : new Set(geometryOf(game.puzzle).peers[selected]),
  );
  /** Cells of the extra units (diagonals, windows), tinted so the extra rule is visible. */
  const diagonalCells = $derived(new Set(geometry.diagonals.flat()));
  const windowCells = $derived(new Set(geometry.windows.flat()));

  // Keep keyboard focus on the selected cell while the board has focus.
  $effect(() => {
    if (selected === null || !board?.contains(document.activeElement)) return;
    board.querySelector<HTMLElement>(`[data-cell="${selected}"]`)?.focus();
  });

  function label(cell: number): string {
    const parts = [
      t('game.cell', { row: geometry.rowOf(cell) + 1, col: geometry.colOf(cell) + 1 }),
    ];
    const value = game.values[cell]!;
    if (value === 0) {
      parts.push(t('game.cell.empty'));
      const notes = digitsOf(game.notes[cell]!);
      const corners = cornerCentre ? digitsOf(game.corners[cell]!) : [];
      if (corners.length) parts.push(t('game.cell.cornerNotes', { notes: corners.join(' ') }));
      if (notes.length)
        parts.push(
          t(cornerCentre ? 'game.cell.centreNotes' : 'game.cell.notes', { notes: notes.join(' ') }),
        );
      const impossible = digitsOf(impossibleIn(cell));
      if (impossible.length)
        parts.push(t('game.cell.impossibleNotes', { notes: impossible.join(' ') }));
      if (notesCheck?.missing.includes(cell)) parts.push(t('game.cell.missingNote'));
    } else {
      parts.push(String(value));
      if (game.puzzle.givens[cell]) parts.push(t('game.cell.given'));
      else if (game.hintCells.includes(cell)) parts.push(t('game.cell.hint'));
      else if (showMistakes && isMistake(game, cell)) parts.push(t('game.cell.wrong'));
    }
    if (diagonalCells.has(cell)) parts.push(t('game.cell.diagonal'));
    if (windowCells.has(cell)) parts.push(t('game.cell.window'));
    const mark = game.colors[cell];
    if (mark === 1) parts.push(t('game.cell.colorA'));
    else if (mark === 2) parts.push(t('game.cell.colorB'));
    return parts.join(', ');
  }

  const focusable = (cell: number) => cell === (selected ?? 0);

  const cornerCentre = $derived(noteStyle === 'cornerCentre');
  /** Where corner notes go, in order: the four corners, then the edges, then the middle. */
  const CORNER_ORDER = [0, 2, 6, 8, 1, 7, 3, 5, 4];

  /** The nine places of a cell's corner notes, each holding a digit or nothing. */
  function cornerSlots(mask: number): (number | null)[] {
    const slots = new Array<number | null>(9).fill(null);
    digitsOf(mask).forEach((d, i) => (slots[CORNER_ORDER[i]!] = d));
    return slots;
  }

  /** Notes repeating a placed digit, found by "Check notes" (corner notes only when shown). */
  const impossibleIn = (cell: number): number =>
    (notesCheck?.impossible[cell] ?? 0) |
    (cornerCentre ? (notesCheck?.impossibleCorners[cell] ?? 0) : 0);

  // Press and drag: the cells crossed so far (pointer events, so mouse, touch and pen alike).
  let drag: number[] | null = null;
  let dragged = false;

  function cellAt(event: PointerEvent): number | null {
    const el = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-cell]');
    return el && board?.contains(el) ? Number(el.dataset.cell) : null;
  }

  function startDrag(event: PointerEvent): void {
    dragged = false;
    const cell = onselectgroup && event.button === 0 ? cellAt(event) : null;
    drag = cell === null ? null : [cell];
  }

  function moveDrag(event: PointerEvent): void {
    if (!drag || !onselectgroup) return;
    const cell = cellAt(event);
    if (cell === null || drag.includes(cell)) return;
    drag = [...drag, cell];
    dragged = true;
    onselectgroup(drag);
  }

  function tap(cell: number): void {
    // The click that ends a drag must not replace the cells it selected.
    if (dragged) dragged = false;
    else onselect(cell);
  }
</script>

<svelte:window onpointerup={() => (drag = null)} onpointercancel={() => (drag = null)} />

<!-- Focus moves between the cells (one is tabbable); the grid only listens for drags. -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
  class="board"
  class:six={geometry.size === 6}
  style:--size={geometry.size}
  class:hidden
  class:draggable={onselectgroup}
  role="grid"
  aria-label={boardLabel}
  aria-multiselectable={onselectgroup ? true : undefined}
  bind:this={board}
  onpointerdown={startDrag}
  onpointermove={moveDrag}
>
  {#each geometry.rows as row, r (r)}
    <div class="row" role="row">
      {#each row as cell (cell)}
        {@const value = game.values[cell]!}
        <div
          role="gridcell"
          data-cell={cell}
          tabindex={focusable(cell) ? 0 : -1}
          aria-selected={isSelected(cell)}
          aria-label={label(cell)}
          class="cell"
          class:box-right={boxEndsRight(geometry, cell)}
          class:box-bottom={boxEndsBelow(geometry, cell)}
          class:selected={isSelected(cell)}
          class:peer={peers.has(cell)}
          class:same={selectedValue !== 0 && value === selectedValue}
          class:given={game.puzzle.givens[cell] !== 0}
          class:hint={game.hintCells.includes(cell)}
          class:wrong={showMistakes && isMistake(game, cell)}
          class:area={area?.includes(cell)}
          class:missing={notesCheck?.missing.includes(cell)}
          class:extra={diagonalCells.has(cell) || windowCells.has(cell)}
          class:mark-a={game.colors[cell] === 1}
          class:mark-b={game.colors[cell] === 2}
          onclick={() => tap(cell)}
          onkeydown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onselect(cell);
            }
          }}
        >
          {#if hidden}
            <!-- Board hidden while paused -->
          {:else if value !== 0}
            {#key value}<span class="value" aria-hidden="true">{value}</span>{/key}
          {:else if cornerCentre}
            {#if game.corners[cell]}
              <span class="corner-notes" aria-hidden="true">
                {#each cornerSlots(game.corners[cell]!) as d, i (i)}
                  <span
                    class:match={d !== null && d === selectedValue}
                    class:impossible={d !== null &&
                      hasDigit(notesCheck?.impossibleCorners[cell] ?? 0, d)}
                  >
                    {d ?? ''}
                  </span>
                {/each}
              </span>
            {/if}
            {#if game.notes[cell]}
              <span
                class="centre-notes"
                class:many={digitsOf(game.notes[cell]!).length > 4}
                aria-hidden="true"
              >
                {#each digitsOf(game.notes[cell]!) as d (d)}
                  <span
                    class:match={d === selectedValue}
                    class:impossible={hasDigit(notesCheck?.impossible[cell] ?? 0, d)}
                  >
                    {d}
                  </span>
                {/each}
              </span>
            {/if}
          {:else if game.notes[cell]}
            <span class="notes" aria-hidden="true">
              {#each geometry.digits as d (d)}
                <span
                  class:match={d === selectedValue}
                  class:impossible={hasDigit(notesCheck?.impossible[cell] ?? 0, d)}
                >
                  {hasDigit(game.notes[cell]!, d) ? d : ''}
                </span>
              {/each}
            </span>
          {/if}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .board {
    container-type: inline-size;
    display: grid;
    grid-template-rows: repeat(var(--size), 1fr);
    width: 100%;
    aspect-ratio: 1;
    border: 2px solid var(--color-border-strong);
    border-radius: var(--radius-board);
    background: var(--color-cell);
    overflow: hidden;
    user-select: none;
  }

  /* Dragging across cells selects them instead of scrolling the page. */
  .board.draggable {
    touch-action: none;
  }

  .row {
    display: grid;
    grid-template-columns: repeat(var(--size), 1fr);
  }

  .cell {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    border-right: 1px solid var(--color-border);
    border-bottom: 1px solid var(--color-border);
    background: var(--color-cell);
    color: var(--color-value-user);
    font-size: calc(100cqi / var(--size) * 0.56 * var(--number-scale));
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    cursor: pointer;
    outline: none;
    transition: background-color var(--duration-micro) var(--ease-out);
  }

  .row:last-child .cell {
    border-bottom: none;
  }

  .cell:last-child {
    border-right: none;
  }

  .cell.box-right {
    border-right: 2px solid var(--color-border-strong);
  }

  .cell.box-bottom {
    border-bottom: 2px solid var(--color-border-strong);
  }

  /* Precedence: selected > error > same number > peer > colour mark > extra unit > normal. */
  .cell.extra {
    background: var(--color-cell-extra);
  }

  .cell.mark-a {
    background: var(--color-mark-a);
  }

  .cell.mark-b {
    background: var(--color-mark-b);
  }

  /* A corner shape on every mark, so colour is not the only signal: circle A, square B. */
  .cell.mark-a::before,
  .cell.mark-b::before {
    content: '';
    position: absolute;
    /* Tucked into the corner, clear of the "1" note. */
    top: 3%;
    left: 3%;
    width: 10%;
    aspect-ratio: 1;
  }

  .cell.mark-a::before {
    border-radius: 50%;
    background: var(--color-mark-a-strong);
  }

  .cell.mark-b::before {
    border-radius: 1px;
    background: var(--color-mark-b-strong);
  }

  .cell.peer {
    background: var(--color-cell-peer);
  }

  .cell.same {
    background: var(--color-cell-same-number);
  }

  .cell.hint {
    background: var(--color-cell-hint-bg);
    color: var(--color-value-hint);
  }

  /* Where a step-by-step hint says to look: shaded and outlined, not colour alone. */
  .cell.area {
    background: var(--color-cell-hint-bg);
    outline: 2px dashed var(--color-value-hint);
    outline-offset: -4px;
  }

  .cell.wrong,
  .cell.missing {
    background: var(--color-cell-error-bg);
    color: var(--color-value-error);
  }

  .cell.selected {
    background: var(--color-cell-selected);
    box-shadow: inset 0 0 0 2px var(--color-primary);
  }

  .cell:focus-visible {
    box-shadow: inset 0 0 0 3px var(--color-primary);
  }

  .cell.given {
    color: var(--color-value-given);
    font-weight: 600;
  }

  /* Non-colour cues: an underline for mistakes, a dot for hints. */
  .cell.wrong::after,
  .cell.missing::after,
  .cell.hint::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 12%;
    transform: translateX(-50%);
  }

  /* Below the notes' bottom row. */
  .cell.missing::after {
    bottom: 3%;
  }

  .cell.wrong::after,
  .cell.missing::after {
    width: 40%;
    height: 2px;
    border-radius: 1px;
    background: var(--color-error);
  }

  .cell.hint::after {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--color-hint);
  }

  .value {
    animation: pop var(--duration-micro) var(--ease-out);
  }

  .cell.wrong .value {
    animation: shake 240ms var(--ease-out);
  }

  /*
   * Soft style: rounded cells separated by small gaps instead of lines, with a
   * wider gap between 3 × 3 boxes (empty 4th and 8th grid tracks). The gap
   * colour is the thin-line colour, so it follows theme and high contrast.
   * Column flow on the board so rows 5–6 and 8–9 follow rows 4 and 7 in order
   * (with row flow, row-placed items would be placed first and the rest
   * would fill the gap tracks).
   */
  :global(:root[data-board-style='soft']) .board {
    grid-auto-flow: column;
    grid-template-columns: 1fr;
    grid-template-rows: repeat(3, 1fr) 3px repeat(3, 1fr) 3px repeat(3, 1fr);
    gap: 2px;
    padding: 2px;
    border: none;
    background: var(--color-border);
  }

  :global(:root[data-board-style='soft']) .row {
    grid-template-columns: repeat(3, 1fr) 3px repeat(3, 1fr) 3px repeat(3, 1fr);
    gap: 2px;
  }

  :global(:root[data-board-style='soft']) .row:nth-child(4) {
    grid-row: 5;
  }

  :global(:root[data-board-style='soft']) .row:nth-child(7) {
    grid-row: 9;
  }

  :global(:root[data-board-style='soft']) .cell:nth-child(4) {
    grid-column: 5;
  }

  :global(:root[data-board-style='soft']) .cell:nth-child(7) {
    grid-column: 9;
  }

  :global(:root[data-board-style='soft']) .cell {
    border: none;
    border-radius: var(--radius-cell);
  }

  /*
   * Soft style on a 6 × 6 board: boxes of 2 rows × 3 columns, so the row gaps
   * come after rows 2 and 4 (the column rules above already fit: 4th column at track 5).
   */
  :global(:root[data-board-style='soft']) .board.six {
    grid-template-rows: repeat(2, 1fr) 3px repeat(2, 1fr) 3px repeat(2, 1fr);
  }

  :global(:root[data-board-style='soft']) .board.six .row {
    grid-template-columns: repeat(3, 1fr) 3px repeat(3, 1fr);
  }

  :global(:root[data-board-style='soft']) .board.six .row:nth-child(3) {
    grid-row: 4;
  }

  :global(:root[data-board-style='soft']) .board.six .row:nth-child(5) {
    grid-row: 7;
  }

  .notes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    width: 100%;
    height: 100%;
    padding: 6%;
    color: var(--color-note);
    font-size: calc(100cqi / var(--size) * 0.26 * var(--number-scale));
    font-weight: 500;
  }

  .notes span {
    display: grid;
    place-items: center;
    border-radius: 3px;
  }

  /* Corner and centre notes (D-026): corner notes around the edges, centre notes in a row. */
  .corner-notes {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(3, 1fr);
    padding: 4%;
    color: var(--color-note);
    font-size: calc(100cqi / var(--size) * 0.24 * var(--number-scale));
    font-weight: 500;
  }

  .corner-notes span,
  .centre-notes span {
    display: grid;
    place-items: center;
    border-radius: 3px;
  }

  .centre-notes {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    max-width: 76%;
    color: var(--color-note);
    font-size: calc(100cqi / var(--size) * 0.24 * var(--number-scale));
    font-weight: 500;
  }

  .centre-notes.many {
    font-size: calc(100cqi / var(--size) * 0.19 * var(--number-scale));
  }

  .notes .match:not(:empty),
  .corner-notes .match,
  .centre-notes .match {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  /*
   * Struck through (a drawn line: text-decoration does not reach the grid item's
   * text reliably), not colour alone. Wins over the identical-number highlight.
   */
  .notes .impossible:not(:empty),
  .corner-notes .impossible,
  .centre-notes .impossible {
    background: linear-gradient(transparent 44%, currentColor 44% 56%, transparent 56%);
    color: var(--color-error);
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.7);
    }
  }

  @keyframes shake {
    20%,
    60% {
      transform: translateX(-12%);
    }
    40%,
    80% {
      transform: translateX(12%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .value,
    .cell.wrong .value {
      animation: none;
    }
  }
</style>
