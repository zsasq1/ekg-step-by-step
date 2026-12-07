/**
 * Строительные блоки урока. Текст урока пишется обычными <p>, <ul>, <strong> внутри <Section>,
 * стили задаёт обёртка страницы урока (.prose).
 */
import { BookOpen, CheckCircle } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { NORMS, type NormKey } from '../../content/norms';
import { Reveal } from '../ui/Reveal';
import s from './LessonKit.module.css';

/** Раздел урока (h2 с якорем — попадает в оглавление). */
export function Section({ id, title, eyebrow, children }: { id: string; title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <section className={s.section} id={id} data-toc={title}>
      {eyebrow && <div className={s.eyebrow}>{eyebrow}</div>}
      <h2 className={s.h2}>{title}</h2>
      {children}
    </section>
  );
}

/** Подзаголовок внутри раздела. */
export function Sub({ children }: { children: ReactNode }) {
  return <h3 className={s.h3}>{children}</h3>;
}

/** Вводный абзац крупным шрифтом. */
export function Lead({ children }: { children: ReactNode }) {
  return <p className={s.lead}>{children}</p>;
}

/** Главная мысль — крупно, по-эппловски. */
export function KeyIdea({ children }: { children: ReactNode }) {
  return (
    <Reveal>
      <p className={s.keyIdea}>{children}</p>
    </Reveal>
  );
}

/** Список ЭКГ-признаков с галочками. */
export function Criteria({ title = 'ЭКГ-признаки', items, source }: { title?: string; items: ReactNode[]; source?: string }) {
  return (
    <div className={s.criteria}>
      <div className={s.criteriaHead}>
        <span className={s.criteriaTitle}>{title}</span>
        {source && <span className={s.criteriaSource}>{source}</span>}
      </div>
      <ol className={s.criteriaList}>
        {items.map((it, i) => (
          <li key={i}>
            <CheckCircle size={20} weight="fill" aria-hidden="true" className={s.check} />
            <span>{it}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Норма из norms.ts: значение методички + пометка чек-листа. inline — в строку текста. */
export function Norm({ k, inline, label }: { k: NormKey; inline?: boolean; label?: string }) {
  const n = NORMS[k] as { label: string; value: string; checklist?: string; note?: string; page?: number };
  if (inline) {
    return (
      <span className={s.normInline}>
        <strong className="num">{n.value}</strong>
        {n.checklist && <span className={s.checkNote}> (в чек-листе: {n.checklist})</span>}
      </span>
    );
  }
  return (
    <div className={s.normRow}>
      <div className={s.normLabel}>{label ?? n.label}</div>
      <div className={s.normValue}>
        <span className="num">{n.value}</span>
        {n.note && <div className={s.normNote}>{n.note}</div>}
        {n.checklist && (
          <div className={s.checkNote}>
            <BookOpen size={13} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px' }} /> в чек-листе: {n.checklist}
          </div>
        )}
      </div>
    </div>
  );
}

/** Таблица норм. */
export function NormTable({ keys, title = 'Нормы' }: { keys: NormKey[]; title?: string }) {
  return (
    <div className={s.normTable}>
      <div className={s.normTableTitle}>{title}</div>
      {keys.map((k) => (
        <Norm key={k} k={k} />
      ))}
      <div className={s.normFoot}>Основное значение — по методичке Кировского ГМУ; пометка — расхождение с чек-листом.</div>
    </div>
  );
}

/** Сравнение двух состояний бок о бок. */
export function Compare({ items }: { items: Array<{ title: ReactNode; tone?: 'heart' | 'accent' | 'neutral'; children: ReactNode }> }) {
  return (
    <div className={s.compare}>
      {items.map((it, i) => (
        <div key={i} className={`${s.compareCard} ${s[it.tone ?? 'neutral']}`}>
          <div className={s.compareTitle}>{it.title}</div>
          <div className={s.compareBody}>{it.children}</div>
        </div>
      ))}
    </div>
  );
}

/** Нумерованные шаги. */
export function Steps({ items }: { items: Array<{ title: ReactNode; children?: ReactNode }> }) {
  return (
    <ol className={s.steps}>
      {items.map((it, i) => (
        <li key={i}>
          <span className={s.stepNum} aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <div className={s.stepTitle}>{it.title}</div>
            {it.children && <div className={s.stepBody}>{it.children}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Рамка для интерактивного виджета с заголовком и подсказкой. */
export function Interactive({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.interactive}>
      <div className={s.interactiveHead}>
        <span className={s.badge}>Интерактив</span>
        <span className={s.interactiveTitle}>{title}</span>
      </div>
      {hint && <p className={s.interactiveHint}>{hint}</p>}
      {children}
    </div>
  );
}

/** Ссылка на страницу методички. */
export function Src({ page, children }: { page?: number; children?: ReactNode }) {
  return (
    <span className={s.src}>
      {children ?? 'Методичка'}
      {page ? `, с. ${page}` : ''}
    </span>
  );
}
