import { NotEquals } from '@phosphor-icons/react';
import type { PresetMeta } from '../../ecg/model';
import { metaRows } from '../../content/labels';
import s from './MetaTable.module.css';

interface Props {
  meta: PresetMeta;
  /** Второй пресет — режим сравнения (две колонки, различия отмечены). */
  compare?: PresetMeta;
  titles?: [string, string];
  caption?: string;
}

/** Свойства пресета (meta) в виде таблицы с человекочитаемыми подписями. */
export function MetaTable({ meta, compare, titles = ['ЭКГ A', 'ЭКГ B'], caption = 'Характеристики ЭКГ' }: Props) {
  if (!compare) {
    const rows = metaRows(meta);
    return (
      <table className={s.table}>
        <caption className={s.caption}>{caption}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.label}</th>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  const a = metaRows(meta);
  const b = metaRows(compare);
  const keys: Array<{ key: string; label: string }> = [];
  for (const r of [...a, ...b]) if (!keys.some((k) => k.key === r.key)) keys.push({ key: r.key, label: r.label });
  return (
    <div className={s.scroll} tabIndex={0} role="region" aria-label="Сравнение характеристик">
      <table className={`${s.table} ${s.cmp}`}>
        <caption className={s.caption}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Параметр</th>
            <th scope="col">{titles[0]}</th>
            <th scope="col">{titles[1]}</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const va = a.find((r) => r.key === k.key)?.value ?? '—';
            const vb = b.find((r) => r.key === k.key)?.value ?? '—';
            const diff = va !== vb;
            return (
              <tr key={k.key} className={diff ? s.diff : ''}>
                <th scope="row">
                  {k.label}
                  {diff && (
                    <span className={s.diffMark}>
                      <NotEquals size={14} weight="bold" aria-hidden="true" />
                      <span className="visually-hidden">различается</span>
                    </span>
                  )}
                </th>
                <td>{va}</td>
                <td>{vb}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
