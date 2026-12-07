import type { ReactNode } from 'react';
import s from './RhythmTable.module.css';

export interface RhythmTableRow {
  /** Название признака (первая колонка). */
  label: ReactNode;
  /** Значения по столбцам (по одному на каждый ритм). */
  cells: ReactNode[];
}

interface Props {
  /** Заголовки столбцов-ритмов (без первой колонки «Признак»). */
  columns: ReactNode[];
  rows: RhythmTableRow[];
  /** Подпись к первой колонке. */
  firstColumn?: string;
  caption?: ReactNode;
  /** Текстовые названия столбцов для узкого экрана (если columns — не строки). */
  columnNames?: string[];
}

/**
 * Таблица сравнения ритмов «признак × ритм». На широком экране — обычная таблица,
 * в узком контейнере (≤ 520 px) строки превращаются в карточки: признак сверху, значения с подписями столбцов.
 */
export function RhythmTable({ columns, rows, firstColumn = 'Признак', caption, columnNames }: Props) {
  const names = columnNames ?? columns.map((c) => (typeof c === 'string' ? c : ''));
  return (
    <div className={s.wrap}>
      <table className={s.table}>
        {caption && <caption className={s.caption}>{caption}</caption>}
        <thead>
          <tr>
            <th scope="col">{firstColumn}</th>
            {columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{r.label}</th>
              {r.cells.map((c, j) => (
                <td key={j} data-label={names[j] ?? ''}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
