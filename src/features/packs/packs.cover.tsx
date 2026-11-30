import type { PackAppearance } from './packs.schema';

const PATTERN_SIZE: Record<PackAppearance['pattern'], string> = {
  dots: '16px 16px',
  grid: '22px 22px',
  stripes: 'auto',
  waves: 'auto',
};

function fallbackAccent(packId: string) {
  let hash = 0;
  for (const char of packId) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return `hsl(${hash} 62% 42%)`;
}

/**
 * Decorative pack background: an accent wash plus a subtle pattern under a
 * card-coloured scrim, so titles and badges stay readable in both themes.
 */
export function PackCover({ appearance, packId }: { appearance?: PackAppearance; packId: string }) {
  const accent = appearance?.accent ?? fallbackAccent(packId);
  const pattern = appearance?.pattern ?? 'grid';
  const line = (percent: number) => `color-mix(in srgb, ${accent} ${percent}%, transparent)`;

  const backgroundImage = {
    dots: `radial-gradient(${line(34)} 1.2px, transparent 1.4px)`,
    grid: `linear-gradient(${line(16)} 1px, transparent 1px), linear-gradient(90deg, ${line(16)} 1px, transparent 1px)`,
    stripes: `repeating-linear-gradient(135deg, ${line(12)} 0 10px, transparent 10px 24px)`,
    waves: `repeating-radial-gradient(circle at 112% 118%, transparent 0 18px, ${line(14)} 18px 20px)`,
  }[pattern];

  return (
    <div aria-hidden='true' className='pointer-events-none absolute inset-0 overflow-hidden'>
      <div className='absolute inset-0' style={{ backgroundImage, backgroundSize: PATTERN_SIZE[pattern] }} />
      <div
        className='absolute inset-0'
        style={{ background: `radial-gradient(120% 90% at 100% 0%, ${line(20)} 0%, transparent 62%)` }}
      />
      <div className='absolute inset-0 bg-gradient-to-b from-card/15 via-card/85 to-card' />
      <div className='absolute inset-x-0 top-0 h-1' style={{ backgroundColor: accent }} />
    </div>
  );
}
