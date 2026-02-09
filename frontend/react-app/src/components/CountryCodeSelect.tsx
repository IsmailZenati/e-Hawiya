import { useMemo, useState, useRef, useEffect, KeyboardEvent } from 'react';
import { COUNTRY_CODES, type CountryCodeOption } from '../data/countryCodes';

type CountryCodeSelectProps = {
  value: string; // dial code, e.g. "+216"
  onChange: (dialCode: string) => void;
};

export function CountryCodeSelect({ value, onChange }: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo<CountryCodeOption | undefined>(
    () => COUNTRY_CODES.find((c) => c.dialCode === value) ?? COUNTRY_CODES[0],
    [value],
  );

  const filtered = useMemo(
    () =>
      COUNTRY_CODES.filter((c) => {
        const q = query.toLowerCase().trim();
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.dialCode.includes(q)
        );
      }),
    [query],
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen((prev) => !prev);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="inline-flex w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <span className="text-lg">{selected?.flag}</span>
          <span className="text-xs text-slate-600">{selected?.name}</span>
        </span>
        <span className="text-sm font-medium text-slate-900">{selected?.dialCode}</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-300 bg-white shadow-soft">
          <div className="border-b border-slate-200 px-3 py-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or code"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand"
            />
          </div>
          <ul
            className="max-h-60 overflow-auto py-1 text-sm text-slate-900"
            role="listbox"
            aria-label="Country calling codes"
          >
            {filtered.map((c) => (
              <li key={c.code + c.dialCode}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(c.dialCode);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-slate-100"
                  role="option"
                  aria-selected={c.dialCode === selected?.dialCode}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-lg">{c.flag}</span>
                    <span className="text-xs text-slate-700">{c.name}</span>
                  </span>
                  <span className="text-xs font-medium text-slate-900">{c.dialCode}</span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-xs text-slate-500">No matches found.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

