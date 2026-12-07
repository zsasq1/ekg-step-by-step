import { Check, CheckCircle, XCircle } from '@phosphor-icons/react';
import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react';
import s from './OptionGroup.module.css';

export interface OptionItem {
  value: string;
  label: ReactNode;
  /** Мелкая подпись под вариантом. */
  hint?: ReactNode;
  /** Заголовок группы — варианты с одинаковым group выводятся под общим подзаголовком. */
  group?: string;
}

interface Props {
  options: OptionItem[];
  /** Выбранные значения. */
  value: string[];
  onChange: (v: string[]) => void;
  multi?: boolean;
  /** В режиме multi — взаимоисключающие значения (например, «нет»). */
  exclusive?: string[];
  /** Ответ проверен: варианты блокируются и раскрашиваются. */
  checked?: boolean;
  /** Правильные значения (показываются после проверки). */
  correct?: string[];
  /** id заголовка вопроса. */
  labelledBy?: string;
  label?: string;
  columns?: 1 | 2;
  /** Номера 1…9 — подсказка для клавиатуры. */
  numbered?: boolean;
  size?: 'md' | 'lg';
}

/** Новое значение выбора (общая логика для клика и горячих клавиш). */
export function toggleOption(cur: string[], v: string, multi: boolean, exclusive: string[] = []): string[] {
  if (!multi) return [v];
  if (cur.includes(v)) return cur.filter((x) => x !== v);
  if (exclusive.includes(v)) return [v];
  return [...cur.filter((x) => !exclusive.includes(x)), v];
}

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Крупные карточки-ответы: radiogroup (стрелки) или набор чекбоксов. После проверки — ✓/✗ + цвет + подпись. */
export function OptionGroup({
  options,
  value,
  onChange,
  multi = false,
  exclusive = [],
  checked = false,
  correct = [],
  labelledBy,
  label,
  columns = 1,
  numbered = true,
  size = 'md',
}: Props) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusIdx = Math.max(
    0,
    options.findIndex((o) => value.includes(o.value)),
  );

  const onKey = (e: KeyboardEvent) => {
    if (multi || checked) return;
    const n = options.length;
    const i = options.findIndex((o) => value.includes(o.value));
    let j: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = i < 0 ? 0 : (i + 1) % n;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = i < 0 ? n - 1 : (i - 1 + n) % n;
    if (j === null) return;
    e.preventDefault();
    onChange([options[j].value]);
    refs.current[j]?.focus();
  };

  const groups: Array<{ title?: string; items: Array<{ o: OptionItem; i: number }> }> = [];
  options.forEach((o, i) => {
    const last = groups[groups.length - 1];
    if (last && last.title === o.group) last.items.push({ o, i });
    else groups.push({ title: o.group, items: [{ o, i }] });
  });

  return (
    <div
      role={multi ? 'group' : 'radiogroup'}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
      className={s.root}
      onKeyDown={onKey}
    >
      {groups.map((g, gi) => (
        <Fragment key={gi}>
          {g.title && (
            <div className={s.groupTitle} aria-hidden="true">
              {g.title}
            </div>
          )}
          <div className={`${s.grid} ${columns === 2 ? s.two : ''}`}>
            {g.items.map(({ o, i }) => {
              const picked = value.includes(o.value);
              const isCorrect = correct.includes(o.value);
              const state = checked ? (picked && isCorrect ? s.correct : picked ? s.wrong : isCorrect ? s.missed : s.dim) : picked ? s.picked : '';
              const status = checked ? (picked && isCorrect ? 'верно' : picked ? 'неверно' : isCorrect ? 'правильный ответ' : '') : '';
              return (
                <button
                  key={o.value}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={picked}
                  aria-disabled={checked || undefined}
                  tabIndex={multi ? 0 : i === focusIdx ? 0 : -1}
                  data-option={i}
                  className={`${s.option} ${s[size]} ${state}`}
                  onClick={() => {
                    if (checked) return;
                    onChange(toggleOption(value, o.value, multi, exclusive));
                  }}
                >
                  <span className={`${s.marker} ${multi ? s.square : ''}`} aria-hidden="true">
                    {checked && picked && isCorrect ? (
                      <CheckCircle weight="fill" />
                    ) : checked && picked ? (
                      <XCircle weight="fill" />
                    ) : checked && isCorrect ? (
                      <CheckCircle weight="bold" />
                    ) : multi && picked ? (
                      <Check weight="bold" />
                    ) : numbered && i < 9 ? (
                      i + 1
                    ) : (
                      ''
                    )}
                  </span>
                  <span className={s.text}>
                    <span className={s.label}>{o.label}</span>
                    {o.hint && <span className={s.hint}>{o.hint}</span>}
                  </span>
                  {status && <span className={s.status}>{status}</span>}
                </button>
              );
            })}
          </div>
        </Fragment>
      ))}
    </div>
  );
}
