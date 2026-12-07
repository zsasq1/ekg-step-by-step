/**
 * AlgoRhythmLab — «правильный или неправильный ритм?».
 * Три плёнки (ровный ритм, небольшие колебания в пределах 0,10 с, синусовая аритмия), калипер для сравнения R-R:
 * поставьте ножки на соседние R и «шагайте» калипером по плёнке. Ответ → разбор со всеми R-R и разницей max − min.
 */
import { CheckCircle, Ruler, XCircle } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { generate, getPreset, sinus, type Preset } from '../../ecg';
import { LIMITS } from '../../content/norms';
import { fmtSec } from '../../ecg/measure';
import { Calipers } from '../ecg/Calipers';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Toggle } from '../ui/Toggle';
import a from './AlgoShared.module.css';

const N = getPreset('normal');
type VariantId = 'a' | 'b' | 'c';
const mk = (id: VariantId, rate: number, resp: number, regular: boolean): Preset => ({
  ...N,
  id: `algo-rr-${id}`,
  title: `Плёнка ${id.toUpperCase()}`,
  rhythm: sinus({ rate, resp: resp || undefined }),
  meta: { ...N.meta, regular, hr: [Math.round(rate * 0.8), Math.round(rate * 1.25)], conclusion: '' },
});
const VARIANTS: Record<VariantId, { label: string; preset: Preset }> = {
  a: { label: 'Плёнка А', preset: mk('a', 75, 0, true) },
  b: { label: 'Плёнка Б', preset: mk('b', 70, 0.25, false) },
  c: { label: 'Плёнка В', preset: mk('c', 75, 0.05, true) },
};
const START = 0.4;
const DUR = 6;

export function AlgoRhythmLab() {
  const [v, setV] = useState<VariantId>('a');
  const [answer, setAnswer] = useState<Partial<Record<VariantId, boolean>>>({});
  const [showAll, setShowAll] = useState(false);
  const preset = VARIANTS[v].preset;

  const { rs, rr } = useMemo(() => {
    const rec = generate(preset, { duration: START + DUR + 1 });
    const rs = rec.beats.map((b) => b.marks.rPeak).filter((t): t is number => t !== undefined && t >= START && t <= START + DUR);
    return { rs, rr: rs.slice(1).map((t, i) => t - rs[i]) };
  }, [preset]);
  const min = Math.min(...rr);
  const max = Math.max(...rr);
  const diff = max - min;
  const regular = diff <= LIMITS.rrTolerance + 1e-9;
  const picked = answer[v];
  const answered = picked !== undefined;
  const right = picked === regular;

  return (
    <div className={a.stack}>
      <SegmentedControl
        label="Плёнка"
        value={v}
        onChange={(x) => {
          setV(x);
          setShowAll(false);
        }}
        options={(Object.keys(VARIANTS) as VariantId[]).map((k) => ({ value: k, label: VARIANTS[k].label }))}
      />

      <Calipers
        key={v}
        preset={preset}
        lead="II"
        start={START}
        duration={DUR}
        initial={[rs[0], rs[0] + 0.5]}
        highlight={showAll ? ['RR'] : []}
        ariaLabel={`${VARIANTS[v].label}: ЭКГ, отведение II, 6 секунд. Сравните интервалы R-R калипером.`}
        caption="Поставьте ножки на вершины двух соседних R, затем тяните синюю подпись калипера — он сдвинется целиком, и вы сравните этот R-R со следующими."
      />

      <div className={a.spread}>
        <div className={a.row} role="group" aria-label="Ваш ответ">
          <span className={a.label}>Ритм этой плёнки:</span>
          {([true, false] as const).map((val) => {
            const state = answered ? (val === regular ? a.chipOk : val === picked ? a.chipBad : '') : '';
            return (
              <button
                key={String(val)}
                type="button"
                className={`${a.chip} ${state}`}
                disabled={answered}
                aria-pressed={picked === val}
                onClick={() => setAnswer((p) => ({ ...p, [v]: val }))}
              >
                {val ? 'Правильный' : 'Неправильный'}
              </button>
            );
          })}
        </div>
        <Toggle checked={showAll} onChange={setShowAll} label="Показать все R-R" />
      </div>

      <div aria-live="polite">
        {(answered || showAll) && (
          <div className={`${a.feedback} ${!answered ? a.info : right ? a.ok : a.bad}`}>
            {!answered ? (
              <Ruler size={22} weight="fill" aria-hidden="true" />
            ) : right ? (
              <CheckCircle size={22} weight="fill" aria-hidden="true" />
            ) : (
              <XCircle size={22} weight="fill" aria-hidden="true" />
            )}
            <div>
              {answered && (
                <p>
                  <strong>{right ? 'Верно.' : 'Не совсем.'}</strong> Ритм <strong>{regular ? 'правильный' : 'неправильный'}</strong>.
                </p>
              )}
              <p className="num">
                R-R на плёнке: {rr.map((x) => fmtSec(x)).join(' · ')}
              </p>
              <p>
                Самый длинный — <strong className="num">{fmtSec(max)}</strong>, самый короткий — <strong className="num">{fmtSec(min)}</strong>, разница{' '}
                <strong className="num">{fmtSec(diff)}</strong> {regular ? '≤' : '>'} 0,10 с →{' '}
                {regular
                  ? diff > 0.03
                    ? 'небольшие колебания в пределах допуска, ритм правильный.'
                    : 'R-R одинаковые, ритм правильный.'
                  : 'ритм неправильный (нерегулярный). ЧСС указывают диапазоном — по наибольшему и наименьшему R-R.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
