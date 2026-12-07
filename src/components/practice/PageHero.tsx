import type { ReactNode } from 'react';
import s from './PageHero.module.css';

interface Props {
  eyebrow: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  /** Справа от заголовка (на широком экране) или под ним. */
  aside?: ReactNode;
  children?: ReactNode;
  compact?: boolean;
}

/** Шапка страниц раздела «Практика» — как на Course, но компактнее. */
export function PageHero({ eyebrow, title, lead, aside, children, compact }: Props) {
  return (
    <header className={`${s.hero} ${compact ? s.compact : ''}`}>
      <div className={s.text}>
        <div className={s.eyebrow}>{eyebrow}</div>
        <h1 className={s.title}>{title}</h1>
        {lead && <p className={s.lead}>{lead}</p>}
        {children}
      </div>
      {aside && <div className={s.aside}>{aside}</div>}
    </header>
  );
}
