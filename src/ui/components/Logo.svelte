<script lang="ts">
  interface Props {
    size?: number;
  }

  let { size = 72 }: Props = $props();

  const cells = [14, 27, 40].flatMap((y) => [14, 27, 40].map((x) => ({ x, y })));
</script>

<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
  <rect width="64" height="64" rx="16" fill="var(--color-primary)" />
  {#each cells as cell (`${cell.x}-${cell.y}`)}
    <rect x={cell.x} y={cell.y} width="10" height="10" rx="2.5" fill="var(--color-on-primary)" />
  {/each}
</svg>
