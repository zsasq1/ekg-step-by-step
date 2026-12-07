import { motion } from 'motion/react';
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import s from './SegmentedControl.module.css';

export interface Segment<T extends string | number> {
  value: T;
  label: ReactNode;
}

interface Props<T extends string | number> {
  value: T;
  onChange: (v: T) => void;
  options: Segment<T>[];
  label: string;
  size?: 'sm' | 'md';
}

/** Сегментированный переключатель iOS (radiogroup, стрелки ←/→). */
export function SegmentedControl<T extends string | number>({ value, onChange, options, label, size = 'md' }: Props<T>) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value);
    let j = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + options.length) % options.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = options.length - 1;
    if (j < 0) return;
    e.preventDefault();
    onChange(options[j].value);
    // фокус переходит вместе с выбором (паттерн radiogroup)
    refs.current[j]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={`${s.root} ${s[size]}`} onKeyDown={onKey}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            ref={(el) => {
              refs.current[i] = el;
            }}
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            className={`${s.item} ${active ? s.active : ''}`}
            onClick={() => onChange(o.value)}
          >
            {active && <motion.span layoutId={`seg-${id}`} className={s.thumb} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className={s.label}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
