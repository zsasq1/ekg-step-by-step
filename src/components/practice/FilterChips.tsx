import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import s from './FilterChips.module.css';

export interface Chip<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  disabled?: boolean;
}

interface Props<T extends string> {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: Chip<T>[];
}

/** Чипы-фильтры (radiogroup): переносятся на узком экране, стрелки ←/→ переключают. */
export function FilterChips<T extends string>({ label, value, onChange, options }: Props<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = options.filter((o) => !o.disabled);
  const onKey = (e: KeyboardEvent) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const i = enabled.findIndex((o) => o.value === value);
    let j = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % enabled.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') j = 0;
    else j = enabled.length - 1;
    const next = enabled[j];
    onChange(next.value);
    const idx = options.findIndex((o) => o.value === next.value);
    refs.current[idx]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={s.root} onKeyDown={onKey}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={o.disabled}
            className={`${s.chip} ${active ? s.active : ''}`}
            onClick={() => onChange(o.value)}
          >
            <span>{o.label}</span>
            {o.count !== undefined && <span className={s.count}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
