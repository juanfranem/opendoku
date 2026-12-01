<script lang="ts">
  import { geometryOf } from '../../domain/board';
  import type { Puzzle } from '../../domain/generator';

  interface Props {
    puzzle: Puzzle;
    title: string;
  }

  let { puzzle, title }: Props = $props();

  const geometry = $derived(geometryOf(puzzle));
  const extra = $derived(new Set([...geometry.diagonals, ...geometry.windows].flat()));
  /** Whether a row or column closes a box (but not the board's outer edge). */
  const isBoxEnd = (line: number, boxSize: number) =>
    line % boxSize === boxSize - 1 && line !== geometry.size - 1;
</script>

<!--
  The clean puzzle (givens only) for printing. Not shown on screen, so it is
  hidden from screen readers too; the screen's own board is not printed.
-->
<section class="print-sheet" aria-hidden="true">
  <h1>{title}</h1>
  <table>
    <tbody>
      {#each geometry.rows as row, r (r)}
        <tr>
          {#each row as cell (cell)}
            <td
              class:box-right={isBoxEnd(geometry.colOf(cell), geometry.boxCols)}
              class:box-bottom={isBoxEnd(r, geometry.boxRows)}
              class:extra={extra.has(cell)}
            >
              {puzzle.givens[cell] || ''}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</section>

<style>
  .print-sheet {
    display: none;
  }

  @media print {
    /* Only the sheet is printed: everything else on the page is hidden. */
    :global(body *) {
      visibility: hidden;
    }

    :global(dialog) {
      display: none;
    }

    .print-sheet {
      position: absolute;
      inset: 0 0 auto;
      display: grid;
      justify-items: center;
      gap: var(--space-6);
      padding-top: var(--space-8);
      color: var(--color-text-primary);
    }

    .print-sheet,
    .print-sheet :global(*) {
      visibility: visible;
    }

    h1 {
      font-size: var(--text-title);
    }

    table {
      width: var(--print-board-size);
      aspect-ratio: 1;
      border: 2px solid var(--color-border-strong);
      border-collapse: collapse;
      table-layout: fixed;
    }

    td {
      border: 1px solid var(--color-border);
      font-size: var(--text-title);
      text-align: center;
      vertical-align: middle;
    }

    td.box-right {
      border-right: 2px solid var(--color-border-strong);
    }

    td.box-bottom {
      border-bottom: 2px solid var(--color-border-strong);
    }

    td.extra {
      background: var(--print-shade);
      /* Browsers leave backgrounds out of prints unless asked. */
      print-color-adjust: exact;
    }
  }
</style>
