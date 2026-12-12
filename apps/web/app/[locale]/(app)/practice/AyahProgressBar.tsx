import { appProgress } from '../../../../styled-system/recipes';

interface Props {
  total: number;
  current: number;
  label: string;
}

export function AyahProgressBar({ total, current, label }: Props) {
  if (total <= 0) return null;
  return (
    <progress
      className={appProgress()}
      value={clampAyah(current, total)}
      max={total}
      aria-label={label}
    />
  );
}

export function clampAyah(current: number, total: number): number {
  return Math.max(1, Math.min(current, total));
}
