import type { ReactNode } from 'react';
import s from './MITableScroll.module.css';

/** Обёртка таблицы урока: на узком экране таблица прокручивается внутри, а не растягивает страницу. */
export function MITableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={s.scroll} role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
