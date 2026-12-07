/**
 * AlgoIntervalLab — измерьте PQ, QRS и QT калипером и дайте клиническую оценку.
 * Четыре плёнки (норма, удлинённый PQ, широкий QRS, укороченный PQ) во II отведении.
 * Проверка с допуском ±0,02 с, кнопка «Показать эталон» ставит ножки на точные границы, итоговая оценка по каждому параметру.
 */
import { CheckCircle, Crosshair, Eye, XCircle } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { avBlock1, generate, getPreset, sinus, type Preset, type TimedBeat } from '../../ecg';
import { fmtSec, type PaperSpeed } from '../../ecg/measure';
import { Calipers } from '../ecg/Calipers';
import { SegmentedControl } from '../ui/SegmentedControl';
import a from './AlgoShared.module.css';

type CaseId = '1' | '2' | '3' | '4';
type Task = 'PQ' | 'QRS' | 'QT';
const N = getPreset('normal');
const mk = (id: string, over: Partial<Preset>): Preset => ({ ...N, id: `algo-int-${id}`, title: 'Тренировочная плёнка', ...over, meta: { ...N.meta, conclusion: '' } });

const CASES: Record<CaseId, { label: string; preset: Preset; hr: number }> = {
  '1': { label: 'Плёнка 1', preset: N, hr: 72 },
  '2': { label: 'Плёнка 2', preset: mk('pq-long', { rhythm: avBlock1({ rate: 68, pr: 0.28 }) }), hr: 68 },
  '3': { label: 'Плёнка 3', preset: mk('qrs-wide', { morph: { ...N.morph, conduction: 'RBBB' }, rhythm: sinus({ rate: 70 }) }), hr: 70 },
  '4': { label: 'Плёнка 4', preset: mk('pq-short', { rhythm: sinus({ rate: 75, pr: 0.1 }) }), hr: 75 },
};
const TASKS: Record<Task, { label: string; how: string; range: (b: TimedBeat) => [number, number] }> = {
  PQ: { label: 'PQ', how: 'от начала P до начала Q (если Q нет — до начала R)', range: (b) => [b.marks.pOn!, b.marks.qrsOn!] },
  QRS: { label: 'QRS', how: 'от начала Q (или R) до конца S', range: (b) => [b.marks.qrsOn!, b.marks.qrsOff!] },
  QT: { label: 'QT', how: 'от начала Q до конца T', range: (b) => [b.marks.qrsOn!, b.marks.tOff!] },
};
const TOL = 0.02;

type Tone = 'ok' | 'warn' | 'bad';
/** Клиническая оценка измеренного значения (методичка: с. 88–89, 95, 101–102, 104). */
export function assessInterval(task: Task, v: number): { tone: Tone; short: string; text: string } {
  if (task === 'PQ') {
    if (v < 0.12) return { tone: 'warn', short: 'укорочен', text: 'укорочен (< 0,12 с): так бывает при предвозбуждении желудочков (WPW, CLC — проведение в обход АВ-узла) и при предсердном ритме' };
    if (v <= 0.2) return { tone: 'ok', short: 'норма', text: 'в норме (0,12–0,20 с): проведение через АВ-узел не нарушено' };
    return { tone: 'bad', short: 'удлинён', text: 'удлинён (> 0,20 с): замедлено АВ-проведение; постоянное удлинение без выпадений QRS — АВ-блокада I степени' };
  }
  if (task === 'QRS') {
    if (v <= 0.1) return { tone: 'ok', short: 'норма', text: 'в норме (0,06–0,10 с): желудочки возбуждаются по нормальным путям' };
    if (v <= 0.12) return { tone: 'warn', short: 'неполная блокада ножки', text: '0,10–0,12 с — признак неполной блокады ножки пучка Гиса' };
    return { tone: 'bad', short: 'расширен', text: 'больше 0,12 с — полная блокада ножки пучка Гиса (широкий QRS бывает и при желудочковых комплексах)' };
  }
  if (v <= 0.4) return { tone: 'ok', short: 'норма', text: 'в пределах 0,40 с; QT всегда оценивают с учётом ЧСС' };
  return { tone: 'warn', short: '> 0,40 с — с учётом ЧСС', text: 'больше 0,40 с: оцените с учётом ЧСС (при редком ритме QT длиннее) и ширины QRS — QT включает QRS' };
}

export function AlgoIntervalLab() {
  const [cid, setCid] = useState<CaseId>('1');
  const [task, setTask] = useState<Task>('PQ');
  const [speed, setSpeed] = useState<PaperSpeed>(50);
  const [legs, setLegs] = useState<[number, number] | null>(null);
  const [results, setResults] = useState<Partial<Record<string, { mine: number; ok: boolean; shown?: boolean }>>>({});
  const c = CASES[cid];

  const { beat, start } = useMemo(() => {
    const rec = generate(c.preset, { duration: 3 });
    const beat = rec.beats.find((b) => (b.marks.pOn ?? -1) > 0.35 && b.marks.qrsOn !== undefined)!;
    return { beat, start: beat.marks.pOn! - 0.12 };
  }, [c.preset]);
  const init: [number, number] = [start + 0.05, start + 0.27];
  const cur = legs ?? init;
  const truth = TASKS[task].range(beat);
  const dTruth = truth[1] - truth[0];
  const dMine = Math.abs(cur[1] - cur[0]);
  const rkey = `${cid}-${task}`;
  const res = results[rkey];

  const check = () => {
    const ok = Math.abs(dMine - dTruth) <= TOL;
    setResults((r) => ({ ...r, [rkey]: { mine: dMine, ok } }));
  };
  const reveal = () => {
    setLegs([truth[0], truth[1]]);
    setResults((r) => ({ ...r, [rkey]: { mine: r[rkey]?.mine ?? dMine, ok: r[rkey]?.ok ?? false, shown: true } }));
  };
  const switchCase = (x: CaseId) => {
    setCid(x);
    setLegs(null);
  };
  const switchTask = (x: Task) => {
    setTask(x);
    setLegs(null);
  };

  const ass = assessInterval(task, dTruth);
  const done = (Object.keys(TASKS) as Task[]).filter((t) => results[`${cid}-${t}`]);

  return (
    <div className={a.stack}>
      <div className={a.row}>
        <SegmentedControl<CaseId> label="Плёнка" value={cid} onChange={switchCase} options={(Object.keys(CASES) as CaseId[]).map((k) => ({ value: k, label: CASES[k].label }))} />
        <SegmentedControl<Task> label="Что измеряем" value={task} onChange={switchTask} options={(Object.keys(TASKS) as Task[]).map((k) => ({ value: k, label: TASKS[k].label }))} />
      </div>
      <p className={a.muted}>
        Задание: измерьте <strong>{TASKS[task].label}</strong> — {TASKS[task].how}. Мерить удобнее на 50 мм/с: 1 мм = 0,02 с.
      </p>

      <Calipers
        key={`${cid}`}
        preset={c.preset}
        lead="II"
        start={start}
        duration={1}
        speed={speed}
        speedControl
        onSpeedChange={setSpeed}
        value={cur}
        onChange={setLegs}
        labels={false}
        range={[-0.6, 1.4]}
        ariaLabel={`${c.label}: один комплекс PQRST во II отведении. Измерьте ${TASKS[task].label}.`}
      />

      <div className={a.row}>
        <button type="button" className={`${a.btn} ${a.primary}`} onClick={check}>
          <Crosshair size={18} aria-hidden="true" /> Проверить {TASKS[task].label}
        </button>
        <button type="button" className={`${a.btn} ${a.ghost}`} onClick={reveal}>
          <Eye size={18} aria-hidden="true" /> Показать эталон
        </button>
      </div>

      <div aria-live="polite">
        {res && (
          <div className={`${a.feedback} ${res.ok ? a.ok : res.shown ? a.info : a.bad}`}>
            {res.ok ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : res.shown ? <Eye size={22} weight="fill" aria-hidden="true" /> : <XCircle size={22} weight="fill" aria-hidden="true" />}
            <div>
              <p>
                {res.ok ? <strong>Точно. </strong> : res.shown ? <strong>Эталон показан. </strong> : <strong>Пока мимо. </strong>}
                Ваш замер {TASKS[task].label}: <span className="num">{fmtSec(res.mine)}</span>, по записи —{' '}
                <strong className="num">{fmtSec(dTruth)}</strong>
                {res.ok ? ' (допуск ±0,02 с — половина миллиметра на 25 мм/с).' : res.shown ? '.' : '. Подвиньте ножки к самому началу и концу элемента или откройте эталон.'}
              </p>
              {(res.ok || res.shown) && (
                <p>
                  Оценка: {TASKS[task].label} <strong className="num">{fmtSec(dTruth)}</strong> — {ass.text}.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {done.length > 0 && (
        <div className={a.card}>
          <h3 className={a.cardTitle}>
            {c.label}: итог ({done.length} из 3)
          </h3>
          <div className={a.tableWrap}>
            <table className={a.table}>
              <thead>
                <tr>
                  <th>Интервал</th>
                  <th>По записи</th>
                  <th>Оценка</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(TASKS) as Task[]).map((t) => {
                  const r = results[`${cid}-${t}`];
                  const [x0, x1] = TASKS[t].range(beat);
                  const as = assessInterval(t, x1 - x0);
                  const badge = as.tone === 'ok' ? a.badgeOk : as.tone === 'warn' ? a.badgeWarn : a.badgeBad;
                  return (
                    <tr key={t}>
                      <td>{t}</td>
                      <td>{r ? fmtSec(x1 - x0) : '—'}</td>
                      <td>{r ? <span className={badge}>{as.short}</span> : 'не измерено'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
