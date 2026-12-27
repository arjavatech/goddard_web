import { X } from 'lucide-react';

interface LabelChipProps {
  name: string;
  color: string;
  onRemove?: () => void;
  size?: 'sm' | 'md';
}

export function LabelChip({ name, color, onRemove, size = 'md' }: LabelChipProps) {
  const bg = `${color}22`;
  const border = `${color}55`;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'}`}
      style={{ backgroundColor: bg, borderColor: border, color }}
    >
      {name}
      {onRemove && (
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onRemove(); }}
          className="ml-0.5 hover:opacity-70 transition-opacity"
          style={{ color }}
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
}
