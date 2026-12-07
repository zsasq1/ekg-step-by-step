/**
 * InfarctLocator — «какая стенка → какие отведения» и обратно.
 * Данные локализации — MI_LOCALIZATION (norms.ts): методичка (табл. 7, с. 109–110) и чек-лист (стр. 11).
 * Реципрокные пары — методичка, с. 110: I ↔ III, aVL ↔ aVF, III ↔ грудные.
 */
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, CheckCircle, XCircle } from '@phosphor-icons/react';
import { useMemo, useState, useId } from 'react';
import { sinus, type LeadName, type Preset } from '../../ecg';
import { acuteMIMorph } from '../../ecg/presets/ischemia';
import { MI_LOCALIZATION } from '../../content/norms';
import { Ecg12Lead, type LeadHighlight } from '../ecg/Ecg12Lead';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import s from './InfarctLocator.module.css';

type Source = 'methodichka' | 'checklist';
type Mode = 'learn' | 'quiz';
export type MIRegion = 'septum' | 'anterior' | 'apex' | 'lateral' | 'highLateral' | 'inferior';

const REGION_LABEL: Record<MIRegion, string> = {
  septum: 'Перегородка',
  anterior: 'Передняя стенка',
  apex: 'Верхушка',
  lateral: 'Боковая стенка',
  highLateral: 'Высокие боковые отделы',
  inferior: 'Нижняя (диафрагмальная) стенка',
};

/** Какие стенки закрашивать для каждой локализации (схема, по названию и отведениям). */
const REGIONS: Record<string, MIRegion[]> = {
  Передний: ['anterior', 'apex'],
  'Передне-перегородочный': ['septum', 'anterior', 'apex'],
  'Передне-боковой': ['apex', 'lateral', 'highLateral'],
  Нижний: ['inferior'],
  Боковой: ['lateral', 'highLateral'],
  Переднеперегородочный: ['septum'],
  Передневерхушечный: ['anterior', 'apex'],
  Переднебоковой: ['lateral'],
  'Распространённый передний': ['septum', 'anterior', 'apex', 'lateral', 'highLateral'],
  'Заднедиафрагмальный (нижний)': ['inferior'],
};
/** В чек-листе «Боковой» — только I, aVL (высокие боковые отделы). */
const REGIONS_CHECKLIST_OVERRIDE: Record<string, MIRegion[]> = { Боковой: ['highLateral'] };

/** Соответствие в другом источнике. */
const PAIR: Record<Source, Record<string, string>> = {
  methodichka: {
    Передний: 'в чек-листе ближе всего «передневерхушечный» (V3–V4)',
    'Передне-перегородочный': 'в чек-листе это «переднеперегородочный» (V1–V2) + «передневерхушечный» (V3–V4); рукописная пометка: «V1, V2, V3 — переднеперегородочный»',
    'Передне-боковой': 'в чек-листе «переднебоковой» — V5–V6, а I, aVL выделены в «боковой»; рукописная пометка: «V4, V5, V6 — переднебоковой»',
    Нижний: 'в чек-листе — «заднедиафрагмальный (нижний)», те же II, III, aVF',
    Боковой: 'в чек-листе «боковой» — только I, aVL; V5–V6 названы «переднебоковым»',
  },
  checklist: {
    Переднеперегородочный: 'в методичке «передне-перегородочный» шире — V1–V4',
    Передневерхушечный: 'в методичке ближе всего «передний» — V2–V4',
    Переднебоковой: 'в методичке «передне-боковой» — V4–V6, I, aVL',
    Боковой: 'в методичке «боковой» — I, aVL и V5–V6',
    'Распространённый передний': 'в методичке такой отдельной строки нет: это передне-перегородочный + передне-боковой',
    'Заднедиафрагмальный (нижний)': 'в методичке — «нижний», те же II, III, aVF',
  },
};

interface Loc {
  name: string;
  leadsText: string;
  leads: LeadName[];
  reciprocal: LeadName[];
  regions: MIRegion[];
  pair: string;
}

/** «V4–V6, I, aVL» → ['V4','V5','V6','I','aVL']. */
function parseLeads(text: string): LeadName[] {
  return text.split(',').flatMap((tok) => {
    const t = tok.trim();
    const m = /^V(\d)–V(\d)$/.exec(t);
    if (m) {
      const out: LeadName[] = [];
      for (let i = +m[1]; i <= +m[2]; i++) out.push(`V${i}` as LeadName);
      return out;
    }
    return [t as LeadName];
  });
}

/** Реципрокные отведения по парам методички: нижний ИМ → I, aVL; передний/боковой → III, aVF. */
const reciprocalFor = (leads: LeadName[]): LeadName[] => (leads.includes('III') || leads.includes('aVF') ? ['I', 'aVL'] : ['III', 'aVF']);

const LOCS: Record<Source, Loc[]> = {
  methodichka: MI_LOCALIZATION.methodichka.map((l) => {
    const leads = parseLeads(l.leads);
    return { name: l.name, leadsText: l.leads, leads, reciprocal: reciprocalFor(leads), regions: REGIONS[l.name] ?? [], pair: PAIR.methodichka[l.name] ?? '' };
  }),
  checklist: MI_LOCALIZATION.checklist.map((l) => {
    const leads = parseLeads(l.leads);
    return {
      name: l.name,
      leadsText: l.leads,
      leads,
      reciprocal: reciprocalFor(leads),
      regions: REGIONS_CHECKLIST_OVERRIDE[l.name] ?? REGIONS[l.name] ?? [],
      pair: PAIR.checklist[l.name] ?? '',
    };
  }),
};

const GRID: LeadName[] = ['I', 'aVR', 'V1', 'V4', 'II', 'aVL', 'V2', 'V5', 'III', 'aVF', 'V3', 'V6'];

const presetCache = new Map<string, Preset>();
function locPreset(loc: Loc): Preset {
  const key = loc.leads.join(',');
  if (!presetCache.has(key)) {
    presetCache.set(key, {
      id: `mi-loc-${key}`,
      title: `Острая стадия ИМ: изменения в ${loc.leadsText}`,
      group: 'ischemia',
      morph: acuteMIMorph(loc.leads, loc.reciprocal),
      rhythm: sinus({ rate: 76 }),
      keyLeads: loc.leads,
      meta: {
        rhythmSource: 'sinus',
        regular: true,
        hr: [74, 78],
        axis: 'normal',
        voltage: 'normal',
        hypertrophy: [],
        blocks: [],
        arrhythmias: [],
        mi: { stage: 'acute', localization: loc.name, leads: loc.leads, reciprocal: loc.reciprocal, qWave: true },
        conclusion: `Острая стадия инфаркта миокарда: ${loc.name.toLowerCase()} (${loc.leadsText}).`,
        findings: [],
      },
    });
  }
  return presetCache.get(key)!;
}

// ───────────────────────── Схема сердца ─────────────────────────

interface HeartProps {
  lit: MIRegion[];
  onPick?: (r: MIRegion) => void;
  label: string;
}

/** Схематичное сердце во фронтальной проекции (ЛЖ справа на рисунке), стенки — кликабельные зоны. */
function HeartMap({ lit, onPick, label }: HeartProps) {
  const on = (r: MIRegion) => lit.includes(r);
  const cls = (r: MIRegion) => `${s.region} ${on(r) ? s.lit : ''} ${onPick ? s.pickable : ''}`;
  const pick = (r: MIRegion) => () => onPick?.(r);
  const lbl = (r: MIRegion) => `${s.rLabel} ${on(r) ? s.rLabelOn : ''}`;
  return (
    <svg viewBox="0 0 400 340" className={s.heart} role="img" aria-label={label}>
      {/* сосуды для ориентира */}
      <path d="M184 82 C182 52 196 30 222 30 C246 30 260 44 262 66" className={s.vessel} />
      <text x="270" y="40" className={s.dText}>
        аорта
      </text>
      {/* силуэт */}
      <path
        d="M78 102 C64 150 70 200 104 236 C140 270 196 290 250 280 C282 274 304 244 302 206 C300 158 282 118 244 96 C212 78 168 76 136 80 C110 84 90 90 78 102 Z"
        className={s.silhouette}
      />
      {/* правый желудочек — для ориентира */}
      <path d="M90 120 C84 170 100 214 140 244 C160 258 184 266 205 268 C190 220 178 150 168 86 C136 88 106 100 90 120 Z" className={s.rv} />
      <text x="122" y="178" className={s.rvText}>
        ПЖ
      </text>

      {/* Нижняя (диафрагмальная) */}
      <path d="M150 262 C190 284 230 290 262 278" className={cls('inferior')} onClick={pick('inferior')} strokeWidth="22" />
      {/* Перегородка */}
      <path d="M170 92 C182 150 196 206 222 252" className={cls('septum')} onClick={pick('septum')} strokeWidth="24" />
      {/* Передняя стенка */}
      <ellipse cx="232" cy="164" rx="30" ry="46" transform="rotate(-18 232 164)" className={cls('anterior')} onClick={pick('anterior')} />
      {/* Верхушка */}
      <circle cx="270" cy="252" r="22" className={cls('apex')} onClick={pick('apex')} />
      {/* Боковая */}
      <path d="M296 176 C298 204 294 224 286 238" className={cls('lateral')} onClick={pick('lateral')} strokeWidth="22" />
      {/* Высокие боковые */}
      <path d="M248 104 C270 118 288 138 296 160" className={cls('highLateral')} onClick={pick('highLateral')} strokeWidth="22" />

      {/* диафрагма */}
      <path d="M40 316 C140 302 260 302 372 316" className={s.diaphragm} />
      <text x="372" y="332" textAnchor="end" className={s.dText}>
        диафрагма
      </text>

      {/* подписи */}
      <text x="150" y="60" textAnchor="end" className={lbl('septum')}>
        перегородка
      </text>
      <line x1="152" y1="64" x2="170" y2="92" className={s.leader} />
      <text x="232" y="168" textAnchor="middle" className={`${s.rLabel} ${on('anterior') ? s.rLabelInside : ''}`}>
        передняя
      </text>
      <text x="314" y="96" className={lbl('highLateral')}>
        высокая
      </text>
      <text x="314" y="112" className={lbl('highLateral')}>
        боковая
      </text>
      <text x="314" y="206" className={lbl('lateral')}>
        боковая
      </text>
      <text x="300" y="282" className={lbl('apex')}>
        верхушка
      </text>
      <text x="142" y="292" textAnchor="end" className={lbl('inferior')}>
        нижняя
      </text>
    </svg>
  );
}

// ───────────────────────── Мини-сетка 12 отведений ─────────────────────────

function LeadGrid({ direct, reciprocal, caption }: { direct: LeadName[]; reciprocal: LeadName[]; caption: string }) {
  return (
    <figure className={s.gridFig}>
      <ul className={s.grid} aria-label={caption}>
        {GRID.map((l) => {
          const d = direct.includes(l);
          const r = reciprocal.includes(l);
          return (
            <li key={l} className={`${s.chip} ${d ? s.chipDirect : ''} ${r ? s.chipRecip : ''}`}>
              <span className={s.chipLead}>{l}</span>
              {d && (
                <span className={s.chipTag}>
                  <ArrowUp weight="bold" aria-hidden="true" /> ST
                </span>
              )}
              {r && (
                <span className={s.chipTag}>
                  <ArrowDown weight="bold" aria-hidden="true" /> ST
                </span>
              )}
              <span className="visually-hidden">{d ? ' — прямые признаки' : r ? ' — реципрокные изменения' : ''}</span>
            </li>
          );
        })}
      </ul>
      <figcaption className={s.legend}>
        <span>
          <span className={`${s.sw} ${s.swDirect}`} aria-hidden="true" /> прямые признаки (подъём ST, Q)
        </span>
        <span>
          <span className={`${s.sw} ${s.swRecip}`} aria-hidden="true" /> реципрокные (депрессия ST)
        </span>
      </figcaption>
    </figure>
  );
}

// ───────────────────────── Виджет ─────────────────────────

export function InfarctLocator() {
  const [source, setSource] = useState<Source>('methodichka');
  const [mode, setMode] = useState<Mode>('learn');
  const locs = LOCS[source];
  const [sel, setSel] = useState(0);
  const qId = `${useId()}-q`;
  const loc = locs[Math.min(sel, locs.length - 1)];

  // Тренировка
  const [order, setOrder] = useState<number[]>(() => shuffle(locs.length));
  const [qi, setQi] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const qLoc = locs[order[qi % order.length] ?? 0];

  const changeSource = (v: Source) => {
    setSource(v);
    setSel(0);
    setOrder(shuffle(LOCS[v].length));
    setQi(0);
    setAnswer(null);
    setScore({ right: 0, total: 0 });
  };

  /** Клик по стенке: самая узкая локализация с этой стенкой; повторный клик — следующая по ширине. */
  const pickRegion = (r: MIRegion) => {
    const cands = locs
      .map((l, i) => ({ i, n: l.regions.length }))
      .filter(({ i }) => locs[i].regions.includes(r))
      .sort((a, b) => a.n - b.n || a.i - b.i)
      .map((c) => c.i);
    if (!cands.length) return;
    const cur = cands.indexOf(sel);
    setSel(cur >= 0 ? cands[(cur + 1) % cands.length] : cands[0]);
  };

  const answerQuiz = (i: number) => {
    if (answer !== null) return;
    setAnswer(i);
    setScore((sc) => ({ right: sc.right + (locs[i].name === qLoc.name ? 1 : 0), total: sc.total + 1 }));
  };
  const nextQuiz = () => {
    setAnswer(null);
    if (qi + 1 >= order.length) {
      setOrder(shuffle(locs.length, order[order.length - 1]));
      setQi(0);
    } else setQi(qi + 1);
  };

  const active = mode === 'learn' ? loc : qLoc;
  const showAnswer = mode === 'learn' || answer !== null;
  const preset = useMemo(() => locPreset(active), [active]);
  const highlight: LeadHighlight[] = showAnswer
    ? [
        { leads: active.leads, tone: 'direct', label: 'Прямые признаки' },
        { leads: active.reciprocal, tone: 'reciprocal', label: 'Реципрокная депрессия ST' },
      ]
    : [];
  const right = answer !== null && locs[answer].name === qLoc.name;

  return (
    <div className={s.root}>
      <div className={s.controls}>
        <SegmentedControl
          label="Режим"
          value={mode}
          onChange={(v) => {
            setMode(v);
            setAnswer(null);
          }}
          options={[
            { value: 'learn', label: 'Стенка → отведения' },
            { value: 'quiz', label: 'Угадай стенку' },
          ]}
        />
        <SegmentedControl
          size="sm"
          label="Источник"
          value={source}
          onChange={changeSource}
          options={[
            { value: 'methodichka', label: 'Методичка' },
            { value: 'checklist', label: 'Чек-лист' },
          ]}
        />
      </div>

      <div className={s.top}>
        <div className={s.heartBox}>
          <HeartMap
            lit={showAnswer ? active.regions : []}
            onPick={mode === 'learn' ? pickRegion : undefined}
            label={
              showAnswer
                ? `Схема сердца, выделено: ${active.regions.map((r) => REGION_LABEL[r].toLowerCase()).join(', ')}`
                : 'Схема сердца: выберите локализацию по отведениям'
            }
          />
          {mode === 'learn' && <p className={s.heartHint}>Нажмите на стенку — или выберите локализацию в списке.</p>}
        </div>

        <div className={s.side}>
          {mode === 'learn' ? (
            <div
              className={s.list}
              role="radiogroup"
              aria-label={`Локализация ИМ — ${source === 'methodichka' ? 'по методичке' : 'по чек-листу'}`}
              onKeyDown={(e) => {
                const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const j = (sel + d + locs.length) % locs.length;
                setSel(j);
                (e.currentTarget.children[j] as HTMLElement | undefined)?.focus();
              }}
            >
              {locs.map((l, i) => (
                <button key={l.name} type="button" role="radio" aria-checked={i === sel} tabIndex={i === sel ? 0 : -1} className={`${s.locBtn} ${i === sel ? s.locOn : ''}`} onClick={() => setSel(i)}>
                  <span className={s.locName}>{l.name}</span>
                  <span className={`${s.locLeads} num`}>{l.leadsText}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className={s.quiz}>
              <p className={s.quizQ} id={qId}>
                Подъём ST и Q — в отведениях, выделенных красным. Какая это локализация{source === 'checklist' ? ' по чек-листу' : ' по методичке'}?
              </p>
              <LeadGrid direct={qLoc.leads} reciprocal={qLoc.reciprocal} caption="Отведения с изменениями" />
              <div className={s.list} role="group" aria-labelledby={qId}>
                {locs.map((l, i) => {
                  const st = answer === null ? '' : l.name === qLoc.name ? s.ansRight : i === answer ? s.ansWrong : s.ansDim;
                  return (
                    <button key={l.name} type="button" className={`${s.locBtn} ${st}`} onClick={() => answer === null && answerQuiz(i)} aria-disabled={answer !== null || undefined} aria-pressed={answer === i}>
                      <span className={s.locName}>{l.name}</span>
                      {answer !== null && l.name === qLoc.name && <CheckCircle weight="fill" aria-hidden="true" className={s.ansIcon} />}
                      {answer !== null && i === answer && l.name !== qLoc.name && <XCircle weight="fill" aria-hidden="true" className={s.ansIcon} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Результат / описание */}
      <div className={s.card} aria-live="polite">
        {mode === 'quiz' && answer === null ? (
          <p className={s.waiting}>
            Счёт: <span className="num">{score.right}</span> из <span className="num">{score.total}</span>. Выберите ответ — покажем стенку на схеме.
          </p>
        ) : (
          <>
            {mode === 'quiz' && (
              <p className={right ? s.fbRight : s.fbWrong}>
                {right ? <CheckCircle weight="fill" aria-hidden="true" /> : <XCircle weight="fill" aria-hidden="true" />}
                <strong>{right ? 'Верно.' : 'Не совсем.'}</strong>
                <span>
                  Счёт: <span className="num">{score.right}</span> из <span className="num">{score.total}</span>
                </span>
              </p>
            )}
            <h3 className={s.cardTitle}>
              {active.name} ИМ <span className="num">· {active.leadsText}</span>
            </h3>
            <dl className={s.dl}>
              <div>
                <dt>Прямые признаки</dt>
                <dd className="num">{active.leads.join(', ')}</dd>
              </div>
              <div>
                <dt>Реципрокно (депрессия ST)</dt>
                <dd className="num">{active.reciprocal.join(', ')}</dd>
              </div>
              <div>
                <dt>Стенки на схеме</dt>
                <dd>{active.regions.map((r) => REGION_LABEL[r]).join(', ')}</dd>
              </div>
            </dl>
            {active.pair && (
              <p className={s.pair}>
                <BookOpen aria-hidden="true" className={s.pairIcon} />
                <span>{active.pair.charAt(0).toUpperCase() + active.pair.slice(1)}.</span>
              </p>
            )}
            {mode === 'learn' && <LeadGrid direct={active.leads} reciprocal={active.reciprocal} caption={`Отведения: ${active.name}`} />}
          </>
        )}
        {mode === 'quiz' && answer !== null && (
          <div className={s.next}>
            <Button size="sm" iconRight={<ArrowRight />} onClick={nextQuiz}>
              Следующая ЭКГ
            </Button>
          </div>
        )}
      </div>

      <Ecg12Lead
        preset={preset}
        highlight={highlight}
        caption={showAnswer ? `Острая стадия: подъём ST с Q в ${active.leadsText}, реципрокная депрессия ST в ${active.reciprocal.join(', ')}.` : 'Найдите отведения с подъёмом ST и патологическим Q.'}
      />
    </div>
  );
}

function shuffle(n: number, avoidFirst?: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (avoidFirst !== undefined && a[0] === avoidFirst && n > 1) [a[0], a[1]] = [a[1], a[0]];
  return a;
}
