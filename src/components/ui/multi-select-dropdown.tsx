import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function MultiSelectDropdown({
  value,
  onValueChange,
  options,
  placeholder,
}: {
  value: string[];
  onValueChange: (values: string[]) => void;
  options: string[];
  placeholder: string;
  label?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15 focus:border-[#0F2D52] transition-all gap-2"
      >
        <div className="flex flex-wrap gap-1 flex-1">
          {value.length === 0 ? (
            <span className="text-slate-400 font-semibold">{placeholder}</span>
          ) : (
            value.map(v => (
              <span key={v} className="inline-flex items-center gap-1 bg-[#EFF5FB] text-[#0F2D52] text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#0F2D52]/10">
                {v}
                <span
                  role="button"
                  onClick={e => { e.stopPropagation(); onValueChange(value.filter(x => x !== v)); }}
                  className="hover:text-red-500 transition-colors cursor-pointer leading-none"
                >×</span>
              </span>
            ))
          )}
        </div>
        <ChevronDown className={`h-4 w-4 flex-shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-100 bg-white shadow-xl overflow-hidden">
          <div className="p-1.5 max-h-52 overflow-y-auto space-y-0.5">
            {options.length > 0 && (
              <div
                className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors border-b border-slate-100 mb-0.5 ${value.length === options.length ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'text-slate-700 hover:bg-slate-50'}`}
                onClick={() => onValueChange(value.length === options.length ? [] : [...options])}
              >
                <span>Select All</span>
                {value.length === options.length && <span className="h-4 w-4 rounded-full bg-[#0F2D52] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">✓</span>}
              </div>
            )}
            {options.map(option => {
              const sel = value.includes(option);
              return (
                <div
                  key={option}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${sel ? 'bg-[#EFF5FB] text-[#0F2D52]' : 'text-slate-700 hover:bg-slate-50'}`}
                  onClick={() => onValueChange(sel ? value.filter(x => x !== option) : [...value, option])}
                >
                  <span>{option}</span>
                  {sel && <span className="h-4 w-4 rounded-full bg-[#0F2D52] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">✓</span>}
                </div>
              );
            })}
            {options.length === 0 && <div className="px-3 py-2 text-xs text-slate-400 font-semibold">No options available</div>}
          </div>
        </div>
      )}
    </div>
  );
}
