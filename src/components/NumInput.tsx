import { useState } from 'react';

/** '' → null, a non-negative number → number, anything else → undefined (ignored). */
function parseNum(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Numeric input that keeps the typed text while focused, so "2." or "" aren't rewritten mid-typing. */
export function NumInput({
  value,
  onChange,
  placeholder,
  label,
  decimal = false,
  className = '',
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder: string;
  label: string;
  decimal?: boolean;
  /** Extra classes, with a leading space. */
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className={`num-input${className}`}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      aria-label={label}
      placeholder={placeholder}
      value={draft ?? (value == null ? '' : String(value))}
      onFocus={(ev) => {
        setDraft(value == null ? '' : String(value));
        ev.target.select();
      }}
      onBlur={() => setDraft(null)}
      onChange={(ev) => {
        const text = ev.target.value;
        setDraft(text);
        const n = parseNum(text);
        if (n !== undefined) onChange(n);
      }}
    />
  );
}
