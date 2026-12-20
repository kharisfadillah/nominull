import React from 'react';

interface SegmentedBarProps {
  percent: number; // 0 to 100
  accent?: 'volt' | 'cyan' | 'amber' | 'vermilion';
  segments?: number;
}

export const SegmentedBar: React.FC<SegmentedBarProps> = ({
  percent,
  accent = 'volt',
  segments = 24,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const filledCount = Math.round((clamped / 100) * segments);

  return (
    <div
      className="grid grid-cols-[repeat(24,1fr)] gap-0.75 h-2.5 w-full"
      style={{ gridTemplateColumns: `repeat(${segments}, 1fr)` }}
      aria-label={`${Math.round(clamped)}%`}
    >
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          className={`bg-surface-3 border border-seg-empty-border [&.filled-volt]:bg-volt [&.filled-volt]:border-volt [&.filled-cyan]:bg-cyan [&.filled-cyan]:border-cyan [&.filled-amber]:bg-amber [&.filled-amber]:border-amber [&.filled-vermilion]:bg-vermilion [&.filled-vermilion]:border-vermilion ${i < filledCount ? `filled-${accent}` : ''}`}
        />
      ))}
    </div>
  );
};
