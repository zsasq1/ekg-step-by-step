/**
 * Виджет «Проводящая система»: импульс бежит по схеме сердца синхронно с курсором на ЭКГ.
 * Этапы: СА-узел → P → сегмент PQ → Q → R → S → ST → T → пауза.
 * Пуск/пауза, шаг вперёд/назад, выбор этапа; при prefers-reduced-motion — только пошаговый режим.
 */
import { CaretLeft, CaretRight, Pause, Play } from '@phosphor-icons/react';
import { useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { generate, getPreset } from '../../ecg';
import { Norm } from '../lesson/LessonKit';
import { EcgStrip, waveText } from '../ecg/EcgStrip';
import { tracePath } from '../ecg/paper';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { BasicsHeartSvg, type HeartPart, type HeartState } from './BasicsHeartSvg';
import sh from './BasicsShared.module.css';
import s from './ConductionAnimator.module.css';

type StageId = 'sa' | 'p' | 'pq' | 'q' | 'r' | 's' | 'st' | 't' | 'rest';

interface StageDef {
  id: StageId;
  chip: string;
  title: string;
  heart: ReactNode;
  ecg: ReactNode;
  color: string;
  active: HeartPart[];
  /** Какую долю этапа показывать при пошаговом режиме. */
  rep: number;
}

const STAGES: StageDef[] = [
  {
    id: 'sa',
    chip: 'СА-узел',
    title: 'Синусовый узел генерирует импульс',
    heart: (
      <>
        В стенке правого предсердия, у впадения верхней полой вены, клетки синусового узла самопроизвольно возбуждаются. Это водитель ритма
        первого порядка: в норме <Norm k="hr" inline />.
      </>
    ),
    ecg: 'Разряд самого узла слишком слаб, чтобы его «увидели» электроды на коже: на ЭКГ пока изолиния.',
    color: 'var(--text-3)',
    active: ['sa'],
    rep: 0.55,
  },
  {
    id: 'p',
    chip: 'P',
    title: 'Возбуждение предсердий — зубец P',
    heart: 'Волна возбуждения расходится по предсердиям: сначала охватывает правое (где лежит синусовый узел), затем левое.',
    ecg: (
      <>
        Зубец P: восходящая часть — правое предсердие, нисходящая — левое. Длительность <Norm k="pDur" inline />.
      </>
    ),
    color: 'var(--wave-p)',
    active: ['sa', 'atria'],
    rep: 0.85,
  },
  {
    id: 'pq',
    chip: 'сегм. PQ',
    title: 'Задержка в АВ-узле — сегмент PQ',
    heart:
      'Импульс «притормаживает» в атриовентрикулярном узле и затем уходит в пучок Гиса. За время задержки предсердия успевают сократиться и дозаполнить желудочки кровью.',
    ecg: (
      <>
        Сегмент PQ — изолиния: ток по тонким волокнам проводящей системы слишком мал для поверхностных электродов. Весь интервал PQ (зубец P +
        сегмент) — <Norm k="pq" inline />.
      </>
    ),
    color: 'var(--wave-pq)',
    active: ['av', 'his'],
    rep: 0.7,
  },
  {
    id: 'q',
    chip: 'Q',
    title: 'Перегородка — зубец Q',
    heart: 'По ножкам пучка Гиса импульс приходит к межжелудочковой перегородке — она возбуждается первой.',
    ecg: (
      <>
        Небольшой отрицательный зубец Q: <Norm k="q" inline />.
      </>
    ),
    color: 'var(--wave-qrs)',
    active: ['branches', 'septum'],
    rep: 0.8,
  },
  {
    id: 'r',
    chip: 'R',
    title: 'Верхушка и основная масса — зубец R',
    heart: 'Через волокна Пуркинье возбуждение почти одновременно охватывает верхушку и основную массу миокарда обоих желудочков.',
    ecg: 'Высокий зубец R — отражение почти полного возбуждения желудочков.',
    color: 'var(--wave-qrs)',
    active: ['purkinje', 'walls', 'ventricles'],
    rep: 0.8,
  },
  {
    id: 's',
    chip: 'S',
    title: 'Базальные отделы — зубец S',
    heart: 'Последними возбуждаются базальные отделы желудочков (их основание, у предсердий).',
    ecg: (
      <>
        Зубец S — окончание возбуждения желудочков. Весь комплекс QRS — <Norm k="qrs" inline />.
      </>
    ),
    color: 'var(--wave-qrs)',
    active: ['base', 'ventricles'],
    rep: 0.9,
  },
  {
    id: 'st',
    chip: 'ST',
    title: 'Желудочки возбуждены целиком — сегмент ST',
    heart: 'Весь миокард желудочков охвачен возбуждением, разности потенциалов между его участками нет.',
    ecg: 'Поэтому сегмент ST лежит на изолинии.',
    color: 'var(--wave-st)',
    active: ['ventricles'],
    rep: 0.5,
  },
  {
    id: 't',
    chip: 'T',
    title: 'Восстановление — зубец T',
    heart: 'Желудочки реполяризуются — восстанавливают исходный заряд и снова готовы к возбуждению.',
    ecg: 'Зубец T: в норме положительный (кроме aVR; в aVL при вертикальной и в III при горизонтальной ЭОС может быть отрицательным), туповершинный и асимметричный. От начала Q до конца T — электрическая систола желудочков (QT).',
    color: 'var(--wave-t)',
    active: ['ventricles'],
    rep: 0.45,
  },
  {
    id: 'rest',
    chip: 'Пауза',
    title: 'Покой до следующего импульса',
    heart: 'Миокард в покое, а синусовый узел постепенно «подзаряжается» до следующего разряда — и цикл повторяется.',
    ecg: (
      <>
        Изолиния до следующего P. Весь цикл — интервал R-R: <Norm k="rrNormal" inline />.
      </>
    ),
    color: 'var(--text-3)',
    active: ['sa'],
    rep: 0.5,
  },
];

const TEMPO = {
  slow: { k: 6, min: 1.0 },
  slower: { k: 10, min: 1.8 },
} as const;
type Tempo = keyof typeof TEMPO;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function ConductionAnimator({ initialStage = 0 }: { initialStage?: number }) {
  const preset = getPreset('normal');
  const reduce = useReducedMotion();

  // ── Временные метки одного цикла
  const cyc = useMemo(() => {
    const rec = generate(preset, { duration: 4 });
    const i = rec.beats.findIndex((b) => (b.pOn ?? 0) > 0.3);
    const m = rec.beats[i].marks;
    const next = rec.beats[i + 1].marks.pOn!;
    const pOn = m.pOn!;
    const qDur = m.qrsOff! - m.qrsOn!;
    const saOn = pOn - 0.06;
    const ranges: Record<StageId, [number, number]> = {
      sa: [saOn, pOn],
      p: [pOn, m.pOff!],
      pq: [m.pOff!, m.qrsOn!],
      q: [m.qrsOn!, m.qrsOn! + qDur / 3],
      r: [m.qrsOn! + qDur / 3, m.qrsOn! + (2 * qDur) / 3],
      s: [m.qrsOn! + (2 * qDur) / 3, m.qrsOff!],
      st: [m.qrsOff!, m.tOn!],
      t: [m.tOn!, m.tOff!],
      rest: [m.tOff!, next - 0.06],
    };
    return { m, next, saOn, qDur, ranges, start: pOn - 0.1, duration: next - pOn + 0.08 };
  }, [preset]);

  const [tempo, setTempo] = useState<Tempo>('slow');
  const [playing, setPlaying] = useState(false);
  /** Позиция: номер этапа + доля внутри этапа. */
  const [pos, setPos] = useState(initialStage + STAGES[initialStage].rep);
  const rootRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce) setPlaying(false);
  }, [reduce]);

  const displayDur = useMemo(
    () =>
      STAGES.map((st) => {
        const [a, b] = cyc.ranges[st.id];
        return Math.max((b - a) * TEMPO[tempo].k, TEMPO[tempo].min);
      }),
    [cyc, tempo],
  );

  useEffect(() => {
    if (!playing || !inView || reduce) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setPos((p) => {
        const k = Math.floor(p);
        let next = p + dt / displayDur[k];
        if (next >= STAGES.length) next -= STAGES.length;
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, inView, reduce, displayDur]);

  const k = Math.min(STAGES.length - 1, Math.floor(pos));
  const stage = STAGES[k];
  const [ra, rb] = cyc.ranges[stage.id];
  const t = ra + (pos - k) * (rb - ra);

  const goTo = (i: number) => {
    setPlaying(false);
    const j = (i + STAGES.length) % STAGES.length;
    setPos(j + STAGES[j].rep);
  };

  // ── Состояние сердца в момент t
  const heart = useMemo<HeartState>(() => {
    const { m, qDur, saOn, next } = cyc;
    const prog = (a: number, b: number) => clamp01((t - a) / (b - a));
    const qOn = m.qrsOn!;
    const qOff = m.qrsOff!;
    const uP = prog(m.pOn!, m.pOff!);
    const atrFade = 1 - prog(qOn, qOff);
    const pqLen = qOn - m.pOff!;
    const tLen = m.tOff! - m.tOn!;
    const depFade = 1 - prog(m.tOn!, m.tOn! + 0.35 * tLen);
    const repol = t >= m.tOn! ? Math.min(prog(m.tOn!, m.tOn! + 0.2 * tLen), 1 - prog(m.tOn! + 0.45 * tLen, m.tOff!)) : 0;
    const saWin = prog(saOn, m.pOn! + 0.02);
    return {
      saPulse: t >= saOn && t <= m.pOn! + 0.02 ? Math.sin(Math.PI * saWin) : 0,
      saCharge: t >= m.tOff! ? prog(m.tOff!, next - 0.06) : 0,
      ra: clamp01(uP / 0.6) * atrFade,
      la: clamp01((uP - 0.35) / 0.65) * atrFade,
      atrialPath: uP,
      atrialPathOpacity: atrFade,
      av: t >= m.pOn! + 0.6 * (m.pOff! - m.pOn!) && t <= qOn ? Math.min(prog(m.pOn! + 0.6 * (m.pOff! - m.pOn!), m.pOff!) * 0.6 + prog(m.pOff!, m.pOff! + 0.2 * pqLen) * 0.4, 1) : 0,
      his: prog(m.pOff! + 0.55 * pqLen, qOn),
      branches: prog(qOn - 0.004, qOn + 0.45 * qDur),
      purkinje: prog(qOn + 0.3 * qDur, qOn + 0.8 * qDur),
      ventPathOpacity: 1 - prog(m.tOn!, m.tOff!),
      septum: prog(qOn, qOn + 0.33 * qDur) * depFade,
      walls: prog(qOn + 0.3 * qDur, qOn + 0.7 * qDur) * depFade,
      base: prog(qOn + 0.62 * qDur, qOff) * depFade,
      repol,
      active: stage.active,
    };
  }, [cyc, t, stage]);

  const canPlay = !reduce;

  return (
    <div className={s.root} ref={rootRef}>
      <div className={s.controls}>
        <div className={s.buttons}>
          <Button variant="secondary" icon={<CaretLeft weight="bold" />} aria-label="Шаг назад" onClick={() => goTo(k - 1)} className={s.iconBtn} />
          {canPlay && (
            <Button icon={playing ? <Pause weight="fill" /> : <Play weight="fill" />} onClick={() => setPlaying((p) => !p)} className={s.playBtn}>
              {playing ? 'Пауза' : 'Пуск'}
            </Button>
          )}
          <Button variant="secondary" icon={<CaretRight weight="bold" />} aria-label="Шаг вперёд" onClick={() => goTo(k + 1)} className={s.iconBtn} />
        </div>
        {canPlay ? (
          <div className={s.tempo}>
            <span className={sh.chipGroupLabel}>Темп</span>
            <SegmentedControl
              size="sm"
              label="Темп анимации"
              value={tempo}
              onChange={setTempo}
              options={[
                { value: 'slow', label: 'медленно' },
                { value: 'slower', label: 'очень медленно' },
              ]}
            />
          </div>
        ) : (
          <p className={s.reduced}>Анимация отключена (системная настройка «Уменьшить движение») — переключайте этапы кнопками.</p>
        )}
      </div>

      <ol className={s.stages} aria-label="Этапы сердечного цикла">
        {STAGES.map((st, i) => (
          <li key={st.id}>
            <button
              type="button"
              className={`${s.stage} ${i === k ? s.stageOn : ''}`}
              aria-current={i === k ? 'step' : undefined}
              onClick={() => goTo(i)}
              style={{ ['--stage' as string]: st.color }}
            >
              <span className={s.stageNum} aria-hidden="true">
                {i + 1}
              </span>
              {st.chip}
            </button>
          </li>
        ))}
      </ol>

      <div className={s.grid}>
        <div className={s.heartBox}>
          <BasicsHeartSvg state={heart} ariaLabel={`Схема проводящей системы сердца. Этап ${k + 1} из ${STAGES.length}: ${stage.title}.`} />
          <ul className={s.legend} aria-label="Обозначения">
            <li>
              <span className={s.sw} style={{ background: 'var(--heart)' }} aria-hidden="true" />
              путь импульса
            </li>
            <li>
              <span className={s.sw} style={{ background: 'var(--wave-p)' }} aria-hidden="true" />
              возбуждение предсердий
            </li>
            <li>
              <span className={s.sw} style={{ background: 'var(--wave-qrs)' }} aria-hidden="true" />
              возбуждение желудочков
            </li>
            <li>
              <span className={s.sw} style={{ background: 'var(--wave-t)' }} aria-hidden="true" />
              восстановление
            </li>
          </ul>
        </div>

        <div className={s.right}>
          <div className={sh.stripTight}>
            <EcgStrip
              preset={preset}
              lead="II"
              speed={50}
              start={cyc.start}
              duration={cyc.duration}
              calibration={false}
              range={[-0.4, 1.3]}
              labels={false}
              hideNote
              ariaLabel={`Один сердечный цикл, отведение II. Курсор на этапе: ${stage.chip}.`}
              overlay={(g) => {
                const [a, b] = cyc.ranges[stage.id];
                const past = tracePath(g.rec, 'II', cyc.saOn, Math.max(cyc.saOn + 0.002, t), g.speed, g.x(cyc.saOn), g.baseline);
                const cxp = g.x(t);
                return (
                  <g>
                    <rect x={g.x(a)} y={0} width={Math.max(0.4, g.x(b) - g.x(a))} height={g.height} fill={stage.color} opacity={0.16} />
                    <text x={Math.max((g.x(a) + g.x(b)) / 2, g.px(44))} y={g.px(16)} fontSize={g.px(12)} textAnchor="middle" fontWeight={700} fill={waveText(stage.color)} className={s.bandText}>
                      {stage.chip}
                    </text>
                    <path d={past} fill="none" stroke="var(--heart)" strokeWidth={2.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                    <line x1={cxp} x2={cxp} y1={g.px(22)} y2={g.height} stroke="var(--heart)" strokeWidth={1.5} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
                    <circle cx={cxp} cy={g.y(g.rec.sample('II', t))} r={g.px(5.5)} fill="var(--trace-head)" stroke="var(--paper-bg)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                  </g>
                );
              }}
            />
          </div>

          <div className={`${sh.card} ${s.info}`} aria-live={playing ? 'off' : 'polite'}>
            <div className={s.infoHead}>
              <span className={s.counter}>
                Этап {k + 1} из {STAGES.length}
              </span>
              <h3 className={s.infoTitle}>{stage.title}</h3>
            </div>
            <dl className={sh.dl}>
              <div>
                <dt>В сердце</dt>
                <dd>{stage.heart}</dd>
              </div>
              <div>
                <dt>На ЭКГ</dt>
                <dd>{stage.ecg}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
