/**
 * HeartRateLab — тренажёр подсчёта ЧСС.
 * Случайная плёнка (ЧСС 45–150), переключатель 25/50 мм/с, калипер для R-R.
 * Студент вводит ЧСС → проверка с допуском ±8 % и разбор по трём формулам (60/R-R, 300|600/большие, 1500|3000/малые).
 */
import { ArrowClockwise, CheckCircle, Lightbulb, XCircle } from '@phosphor-icons/react';
import { useMemo, useState, type FormEvent } from 'react';
import { generate, getPreset, sinus, type Preset } from '../../ecg';
import { fmtNum, fmtSec, type PaperSpeed } from '../../ecg/measure';
import { Calipers } from '../ecg/Calipers';
import { SegmentedControl } from '../ui/SegmentedControl';
import a from './AlgoShared.module.css';

const BASE = getPreset('normal');
/** R-R в мм при 25 мм/с: 10 мм (150 в мин) … 33 мм (≈ 45 в мин). */
const MM_MIN = 10;
const MM_MAX = 33;
const TOL = 0.08;

const randMm = (not?: number) => {
  let v = not ?? 0;
  while (v === not) v = MM_MIN + Math.floor(Math.random() * (MM_MAX - MM_MIN + 1));
  return v;
};

function rateClass(hr: number) {
  if (hr < 60) return { text: 'брадикардия (< 60 в мин)', tone: 'warn' as const };
  if (hr > 90) return { text: 'тахикардия (> 90 в мин; по чек-листу — уже > 80)', tone: 'warn' as const };
  if (hr > 80) return { text: 'норма по методичке (60–90), но по чек-листу > 80 — уже тахикардия', tone: 'ok' as const };
  return { text: 'норма (60–90 в мин)', tone: 'ok' as const };
}

export function HeartRateLab() {
  const [rrMm25, setRrMm25] = useState(() => randMm(20));
  const [seed, setSeed] = useState(11);
  const [speed, setSpeed] = useState<PaperSpeed>(25);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<null | { ok: boolean; value: number }>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const rr = rrMm25 / 25; // с
  const hr = 60 / rr;
  const preset: Preset = useMemo(() => {
    const r = 1500 / rrMm25;
    return {
      ...BASE,
      id: `algo-hrlab-${rrMm25}`,
      title: 'Тренировочная плёнка',
      rhythm: sinus({ rate: r }),
      meta: { ...BASE.meta, hr: [Math.floor(r), Math.ceil(r)], conclusion: '' },
    };
  }, [rrMm25]);

  // Первую вершину R ставим на жирную линию (x = 15 мм), чтобы было удобно считать клетки.
  const duration = speed === 25 ? 4 : 3;
  const start = useMemo(() => {
    const rec = generate(preset, { duration: 3, seed });
    const r = rec.beats.find((b) => (b.marks.rPeak ?? -1) > 0.4)!.marks.rPeak!;
    return r - 7 / speed;
  }, [preset, seed, speed]);

  const mmRR = rr * speed;
  const big = mmRR / 5;
  const k = speed === 25 ? 300 : 600;
  const kSmall = speed === 25 ? 1500 : 3000;
  const cls = rateClass(hr);

  const check = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(answer.replace(',', '.'));
    if (!Number.isFinite(v) || v <= 0) return;
    const ok = Math.abs(v - hr) <= Math.max(3, hr * TOL);
    setResult({ ok, value: v });
    setShowSolution(true);
    setScore((sc) => ({ right: sc.right + (ok ? 1 : 0), total: sc.total + 1 }));
  };
  const next = () => {
    setRrMm25((v) => randMm(v));
    setSeed((x) => x + 1);
    setAnswer('');
    setResult(null);
    setShowSolution(false);
  };

  return (
    <div className={a.stack}>
      <div className={a.spread}>
        <SegmentedControl<PaperSpeed>
          label="Скорость записи"
          value={speed}
          onChange={setSpeed}
          options={[
            { value: 25, label: '25 мм/с' },
            { value: 50, label: '50 мм/с' },
          ]}
        />
        <span className={`${a.muted} num`} aria-live="polite">
          {score.total ? `Верно: ${score.right} из ${score.total}` : 'Попыток пока нет'}
        </span>
      </div>

      <Calipers
        key={`${rrMm25}-${seed}`}
        preset={preset}
        seed={seed}
        lead="II"
        start={start}
        duration={duration}
        speed={speed}
        initial={[start + 0.12, start + 0.12 + Math.min(0.6, rr * 0.7)]}
        labels={false}
        ariaLabel={`Тренировочная ЭКГ, отведение II, ${speed} мм/с. Измерьте R-R и посчитайте ЧСС.`}
        caption={
          speed === 25
            ? '1 мм = 0,04 с, большая клетка (5 мм) = 0,20 с. Первая вершина R стоит на жирной линии.'
            : '1 мм = 0,02 с, большая клетка (5 мм) = 0,10 с. Первая вершина R стоит на жирной линии.'
        }
      />

      <form className={a.row} onSubmit={check}>
        <label className={a.field}>
          <span className={a.label}>Ваш ответ, ЧСС в минуту</span>
          <input
            className={a.input}
            type="number"
            inputMode="numeric"
            min={20}
            max={300}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={!!result}
          />
        </label>
        <div className={a.row} style={{ alignSelf: 'flex-end' }}>
          <button type="submit" className={`${a.btn} ${a.primary}`} disabled={!answer || !!result}>
            Проверить
          </button>
          {!result && (
            <button type="button" className={`${a.btn} ${a.ghost}`} onClick={() => setShowSolution((v) => !v)} aria-expanded={showSolution}>
              <Lightbulb size={18} aria-hidden="true" />
              {showSolution ? 'Скрыть решение' : 'Показать решение'}
            </button>
          )}
          <button type="button" className={a.btn} onClick={next}>
            <ArrowClockwise size={18} aria-hidden="true" /> Новая плёнка
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {result && (
          <div className={`${a.feedback} ${result.ok ? a.ok : a.bad}`}>
            {result.ok ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <XCircle size={22} weight="fill" aria-hidden="true" />}
            <div>
              <p>
                <strong>{result.ok ? 'Верно.' : 'Не совсем.'}</strong> Ваш ответ — <span className="num">{fmtNum(result.value, 0)}</span>, на плёнке —{' '}
                <strong className="num">{Math.round(hr)} в мин</strong>
                {result.ok ? ' (допуск ±8 % — так точно считают «на глаз»).' : '. Сверьтесь с разбором ниже.'}
              </p>
            </div>
          </div>
        )}
        {showSolution && (
          <div className={`${a.feedback} ${a.info}`} style={{ marginTop: result ? 8 : 0 }}>
            <Lightbulb size={22} weight="fill" aria-hidden="true" />
            <div>
              <p>
                R-R = <strong className="num">{fmtNum(mmRR, 0)} мм</strong> при {speed} мм/с = <strong className="num">{fmtSec(rr)}</strong> (1 мм ={' '}
                {speed === 25 ? '0,04' : '0,02'} с).
              </p>
              <ul className={a.formula}>
                <li>
                  <code>60 / R-R</code>: 60 / {fmtNum(rr, 2)} ≈ <strong>{Math.round(hr)}</strong>
                </li>
                <li>
                  <code>{k} / большие клетки</code>: {k} / {fmtNum(big, 1)} ≈ <strong>{Math.round(k / big)}</strong>
                </li>
                <li>
                  <code>{kSmall} / малые клетки</code>: {kSmall} / {fmtNum(mmRR, 0)} ≈ <strong>{Math.round(kSmall / mmRR)}</strong>
                </li>
              </ul>
              <p>
                Вывод: <strong>{Math.round(hr)} в мин</strong> — {cls.text}.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
