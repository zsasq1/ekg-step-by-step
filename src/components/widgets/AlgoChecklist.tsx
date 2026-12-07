/**
 * AlgoChecklist — «чек-лист расшифровки» на живой ЭКГ.
 * Шесть шагов методички (с. 90–93). У каждого шага: что смотреть, в каких отведениях, нормы, ссылка на урок
 * и «ответ для этой ЭКГ», посчитанный по самой записи. Шаги можно отмечать — по завершении открывается заключение.
 */
import { ArrowRight, CaretDown, CheckCircle, Circle, Eye, EyeSlash } from '@phosphor-icons/react';
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AXIS_LABEL, generate, getPreset, qrsAmplitudes, rrIntervals, type LimbLead } from '../../ecg';
import { LIMITS, type NormKey } from '../../content/norms';
import { fmtNum, fmtSec } from '../../ecg/measure';
import { Ecg12Lead } from '../ecg/Ecg12Lead';
import { Norm } from '../lesson/LessonKit';
import { SegmentedControl } from '../ui/SegmentedControl';
import { fmtDeg, rOrder } from './AxisWheel';
import { limbData } from './AlgoLimbLeads';
import a from './AlgoShared.module.css';
import s from './AlgoChecklist.module.css';

type ExampleId = 'normal' | 'axis-left' | 'low-voltage';
const EXAMPLES: Array<{ id: ExampleId; label: string }> = [
  { id: 'normal', label: 'ЭКГ 1' },
  { id: 'axis-left', label: 'ЭКГ 2' },
  { id: 'low-voltage', label: 'ЭКГ 3' },
];

interface Analysis {
  answers: ReactNode[];
  conclusion: string;
}

function analyse(id: ExampleId): Analysis {
  const p = getPreset(id);
  const rec = generate(p, { duration: 10.5 });
  const rr = rrIntervals(rec).filter((x) => x > 0.15);
  const mean = rr.reduce((x, y) => x + y, 0) / rr.length;
  const diff = Math.max(...rr) - Math.min(...rr);
  const hr = Math.round(60 / mean);
  const r = Object.fromEntries((['I', 'II', 'III'] as LimbLead[]).map((l) => [l, qrsAmplitudes(p.morph, l).r * 10])) as Record<LimbLead, number>;
  const rmax = Math.max(r.I, r.II, r.III);
  const sum = r.I + r.II + r.III;
  const mm = (x: number) => fmtNum(Math.round(x * 2) / 2, Number.isInteger(Math.round(x * 2) / 2) ? 0 : 1);
  const b = rec.beats.find((x) => (x.marks.pOn ?? -1) > 1)!.marks;
  const P = b.pOff! - b.pOn!;
  const PQ = b.qrsOn! - b.pOn!;
  const QRS = b.qrsOff! - b.qrsOn!;
  const QT = b.tOff! - b.qrsOn!;
  const intervalsOk = P <= LIMITS.pDurMax + 1e-9 && PQ >= LIMITS.prMin && PQ <= LIMITS.prMax && QRS <= LIMITS.qrsMax && QT <= LIMITS.qtMax;
  const amps = limbData(p.meta.axisDeg ?? p.morph.axis ?? 50).amps;
  const voltageOk = rmax > LIMITS.voltageRmaxMm && sum > LIMITS.voltageSumMm;

  return {
    answers: [
      <>
        P есть перед каждым QRS, (+) во II и (−) в aVR, одинаковой формы → <strong>ритм синусовый</strong>.{' '}
        {diff < 0.005 ? (
          <>Все R-R одинаковые</>
        ) : (
          <>
            R-R различаются на <span className="num">{fmtSec(diff)}</span> ({diff <= LIMITS.rrTolerance + 1e-9 ? '≤' : '>'}{' '}
            {fmtSec(LIMITS.rrTolerance)})
          </>
        )}{' '}
        →{' '}
        <strong>{diff <= LIMITS.rrTolerance + 1e-9 ? 'правильный' : 'неправильный'}</strong>.
      </>,
      <>
        R-R ≈ <span className="num">{fmtSec(mean)}</span> ≈ <span className="num">{fmtNum((mean * 25) / 5, 1)}</span> большой клетки при 25 мм/с → ЧСС = 60 /{' '}
        {fmtNum(mean, 2)} ≈ <strong className="num">{hr} в мин</strong> —{' '}
        {hr < LIMITS.hrMin ? 'брадикардия' : hr > LIMITS.hrMax ? 'тахикардия' : 'норма'}.
      </>,
      <>
        RI ≈ {mm(r.I)}, RII ≈ {mm(r.II)}, RIII ≈ {mm(r.III)} мм. Rmax = {mm(rmax)} мм {rmax > 5 ? '>' : '≤'} 5, сумма = {mm(sum)} мм{' '}
        {sum > 15 ? '>' : '≤'} 15 → <strong>{voltageOk ? 'вольтаж достаточный' : 'вольтаж снижен'}</strong>.
      </>,
      <>
        По R − S: <strong className="num">{rOrder(amps)}</strong>
        {p.meta.axis === 'sharpLeft' || p.meta.axis === 'left' ? ', SIII > RIII, R aVL максимальный' : ''} →{' '}
        <strong>{AXIS_LABEL[p.meta.axis]}</strong> (α ≈ <span className="num">{fmtDeg(p.meta.axisDeg ?? 0)}</span>).
      </>,
      <>
        Во II: P <span className="num">{fmtSec(P)}</span>, PQ <span className="num">{fmtSec(PQ)}</span>, QRS <span className="num">{fmtSec(QRS)}</span>, QT{' '}
        <span className="num">{fmtSec(QT)}</span>. Патологических Q нет, ST на изолинии, T направлен так же, как основной зубец QRS →{' '}
        <strong>{intervalsOk ? 'в пределах нормы' : 'есть отклонения'}</strong>.
      </>,
      <>
        Нарушений ритма и проводимости, признаков гипертрофии и коронарной недостаточности нет
        {voltageOk ? '' : '; есть снижение амплитуды QRS — повод искать поражение миокарда или перикарда (ПИКС, выпот), эмфизему'}
        {p.meta.axis === 'sharpLeft' ? '; отклонение оси влево требует поиска причины (гипертрофия ЛЖ, блокада ветвей левой ножки)' : ''}.
      </>,
    ],
    conclusion: p.meta.conclusion,
  };
}

interface Step {
  title: string;
  short: string;
  look: ReactNode[];
  leads: string;
  norms: NormKey[];
  links: Array<{ to: string; label: string }>;
}

const STEPS: Step[] = [
  {
    title: 'Водитель ритма и регулярность',
    short: 'синусовый? правильный?',
    look: ['есть ли P и стоит ли он перед каждым QRS', 'направление P: (+) во II, (−) в aVR; одинаковая форма P', 'равны ли интервалы R-R (разница не больше 0,10 с)'],
    leads: 'P — во II и aVR; R-R — в длинной записи (ритмограмма II)',
    norms: ['pPolarity', 'rrRegular'],
    links: [{ to: '/lesson/rhythm-source', label: 'Шаг 1. Ритм' }],
  },
  {
    title: 'ЧСС',
    short: '60 / R-R',
    look: ['при правильном ритме: 60 / R-R (с) или 300 / число больших клеток (25 мм/с)', 'при неправильном — по наибольшему и наименьшему R-R, указывают диапазон'],
    leads: 'любое отведение с хорошо видными R (обычно II)',
    norms: ['hr', 'speed25'],
    links: [{ to: '/lesson/heart-rate', label: 'Шаг 2. ЧСС' }],
  },
  {
    title: 'Вольтаж зубцов',
    short: 'Rmax и сумма R',
    look: ['наибольший R в стандартных отведениях больше 5 мм?', 'RI + RII + RIII больше 15 мм?'],
    leads: 'стандартные: I, II, III',
    norms: ['voltage'],
    links: [{ to: '/lesson/voltage', label: 'Шаг 3. Вольтаж' }],
  },
  {
    title: 'Электрическая ось',
    short: 'где R − S больше',
    look: ['визуально: в каком из I, II, III зубец R (точнее, R − S) самый большой', 'графически: алгебраические суммы QRS в двух отведениях → угол α'],
    leads: 'отведения от конечностей: I, II, III, aVL, aVF',
    norms: ['axisNormal', 'axisLeft', 'axisRight'],
    links: [{ to: '/lesson/axis', label: 'Шаг 4. Электрическая ось' }],
  },
  {
    title: 'Зубцы и интервалы',
    short: 'P, PQ, QRS, QT',
    look: ['P, PQ, QRS, QT — длительность и форма', 'патологический Q, положение ST и зубец T — во всех отведениях'],
    leads: 'чаще II; Q, ST, T и R-R — по всем отведениям',
    norms: ['pDur', 'pq', 'qrs', 'qt'],
    links: [{ to: '/lesson/intervals', label: 'Шаг 5. Зубцы и интервалы' }],
  },
  {
    title: 'Клиническая оценка',
    short: 'собираем синдромы',
    look: [
      'нарушения ритма и проводимости',
      'гипертрофия различных отделов сердца',
      'коронарная недостаточность: ишемия, повреждение, некроз',
      'снижение амплитуды QRS (ПИКС, поражение миокарда, перикарда)',
    ],
    leads: 'вся запись; локализацию — по группам отведений',
    norms: [],
    links: [
      { to: '/lesson/sinus-arrhythmias', label: 'Нарушения ритма' },
      { to: '/lesson/av-blocks', label: 'Проводимость' },
      { to: '/lesson/ventricular-hypertrophy', label: 'Гипертрофии' },
      { to: '/lesson/ischemia', label: 'ИБС' },
    ],
  },
];

export function AlgoChecklist() {
  const [ex, setEx] = useState<ExampleId>('normal');
  const [open, setOpen] = useState<number | null>(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const uid = useId().replace(/:/g, '');
  const heads = useRef<Array<HTMLButtonElement | null>>([]);
  const data = useMemo(() => analyse(ex), [ex]);
  const count = STEPS.filter((_, i) => done[`${ex}-${i}`]).length;

  return (
    <div className={a.stack}>
      <SegmentedControl<ExampleId> label="Пример ЭКГ" value={ex} onChange={setEx} options={EXAMPLES.map((e) => ({ value: e.id, label: e.label }))} />
      <Ecg12Lead key={ex} preset={ex} caption="Разберите эту ЭКГ по шагам ниже. Скорость 25 мм/с, внизу — ритмограмма II отведения." />

      <div className={s.progress}>
        <div className={s.bar} aria-hidden="true">
          <span style={{ transform: `scaleX(${count / STEPS.length})` }} />
        </div>
        <span className={`${a.muted} num`} aria-live="polite">
          Выполнено шагов: {count} из {STEPS.length}
        </span>
      </div>

      <ol className={s.list}>
        {STEPS.map((st, i) => {
          const k = `${ex}-${i}`;
          const isOpen = open === i;
          const isDone = !!done[k];
          const panel = `${uid}-p${i}`;
          return (
            <li key={i} className={`${s.item} ${isOpen ? s.itemOpen : ''}`}>
              <div className={s.head}>
                <button
                  type="button"
                  className={s.toggleDone}
                  aria-pressed={isDone}
                  aria-label={`Шаг ${i + 1} ${isDone ? 'выполнен' : 'не выполнен'}`}
                  onClick={() => setDone((d) => ({ ...d, [k]: !d[k] }))}
                >
                  {isDone ? <CheckCircle size={28} weight="fill" className={s.doneIcon} /> : <Circle size={28} />}
                </button>
                <button
                  ref={(el) => {
                    heads.current[i] = el;
                  }}
                  type="button"
                  className={s.headBtn}
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span className={s.num}>{i + 1}</span>
                  <span className={s.titles}>
                    <span className={s.title}>{st.title}</span>
                    <span className={s.short}>{st.short}</span>
                  </span>
                  <CaretDown size={18} className={s.caret} aria-hidden="true" />
                </button>
              </div>
              {isOpen && (
                <div id={panel} className={s.body}>
                  <div className={s.cols}>
                    <div>
                      <div className={a.label}>Что смотреть</div>
                      <ul className={s.ul}>
                        {st.look.map((x, j) => (
                          <li key={j}>{x}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className={a.label}>Где</div>
                      <p className={s.where}>{st.leads}</p>
                      {st.norms.length > 0 && (
                        <>
                          <div className={a.label}>Нормы</div>
                          <ul className={s.ul}>
                            {st.norms.map((n) => (
                              <li key={n}>
                                <Norm k={n} inline />
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                  <div className={a.row}>
                    <button
                      type="button"
                      className={a.btn}
                      aria-pressed={!!shown[k]}
                      onClick={() => setShown((x) => ({ ...x, [k]: !x[k] }))}
                    >
                      {shown[k] ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      {shown[k] ? 'Скрыть ответ' : 'Ответ для этой ЭКГ'}
                    </button>
                    {st.links.map((l) => (
                      <Link key={l.to} to={l.to} className={s.link}>
                        {l.label} <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                  <div aria-live="polite">{shown[k] && <div className={`${a.feedback} ${a.info}`}><p>{data.answers[i]}</p></div>}</div>
                  {!isDone && (
                    <div>
                      <button
                        type="button"
                        className={`${a.btn} ${a.primary}`}
                        onClick={() => {
                          setDone((d) => ({ ...d, [k]: true }));
                          setOpen(i + 1 < STEPS.length ? i + 1 : null);
                          // кнопка исчезнет вместе с панелью — переносим фокус на заголовок следующего шага
                          requestAnimationFrame(() => heads.current[Math.min(i + 1, STEPS.length - 1)]?.focus());
                        }}
                      >
                        Готово, следующий шаг
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div aria-live="polite">
        {count === STEPS.length && (
          <div className={`${a.feedback} ${a.ok}`}>
            <CheckCircle size={22} weight="fill" aria-hidden="true" />
            <div>
              <p>
                <strong>Заключение:</strong> {data.conclusion}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
