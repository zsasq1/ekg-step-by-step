import { ArrowCounterClockwise, ArrowRight, BookOpenText, CheckCircle, Crosshair, Shuffle, XCircle } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import { useReducedMotion } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import { Ecg12Lead, type LeadHighlight } from '../components/ecg/Ecg12Lead';
import { EcgStrip } from '../components/ecg/EcgStrip';
import { explainStep, type Explanation } from '../components/practice/explain';
import { ExplainMarks, explainPad } from '../components/practice/ExplainMarks';
import { FilterChips } from '../components/practice/FilterChips';
import { presetHighlight } from '../components/practice/highlight';
import { OptionGroup, toggleOption } from '../components/practice/OptionGroup';
import { PageHero } from '../components/practice/PageHero';
import { Verdict } from '../components/practice/Verdict';
import {
  AXIS_OPTIONS,
  BLOCK_OPTIONS,
  HR_CATS,
  HYPERTROPHY_OPTIONS,
  ISCH_KIND_OPTIONS,
  MI_LOC_OPTIONS,
  MI_STAGE_OPTIONS,
  NONE,
  REGULAR_OPTIONS,
  SOURCE_OPTIONS,
  STEPS,
  correctValues,
  emptyAnswers,
  evaluate,
  isAnswered,
  type Answers,
  type StepId,
  type StepResult,
} from '../components/practice/trainer';
import { Button } from '../components/ui/Button';
import { ProgressRing } from '../components/ui/ProgressRing';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import type { LeadName, Preset, PresetGroup } from '../ecg/model';
import { GROUP_LABEL, PRESETS, getPreset, hasPreset } from '../ecg/presets';
import { useProgress } from '../store/progress';
import s from './Trainer.module.css';
import { useMedia } from '../hooks/useMedia';

type GroupFilter = 'all' | PresetGroup;
const GROUPS = Object.keys(GROUP_LABEL) as PresetGroup[];

/** Состояние разбора одной ЭКГ — чтобы «Прошлая ЭКГ» вернула её вместе с ответами. */
interface SessionSnapshot {
  stepIdx: number;
  answers: Answers;
  results: Array<StepResult | null>;
  stripLead: LeadName;
}
interface CaseRef {
  id: string;
  round: number;
  caseNo: number;
  group: GroupFilter;
}

function pickRandom(pool: Preset[], exclude?: string): Preset | undefined {
  if (!pool.length) return undefined;
  const rest = pool.length > 1 ? pool.filter((p) => p.id !== exclude) : pool;
  return rest[Math.floor(Math.random() * rest.length)];
}

export default function TrainerPage() {
  const [params, setParams] = useSearchParams();
  const groupParam = params.get('group');
  const group: GroupFilter = groupParam && (GROUPS as string[]).includes(groupParam) ? (groupParam as PresetGroup) : 'all';
  const pool = useMemo(() => (group === 'all' ? PRESETS : PRESETS.filter((p) => p.group === group)), [group]);
  const idParam = params.get('id');
  const preset = idParam && hasPreset(idParam) ? getPreset(idParam) : null;
  const [round, setRound] = useState(0);
  const [caseNo, setCaseNo] = useState(1);
  const trainer = useProgress((st) => st.trainer);
  // История случаев для кнопки «Прошлая ЭКГ» и сохранённые разборы (по ключу сессии)
  const [past, setPast] = useState<CaseRef[]>([]);
  const seq = useRef({ round: 0, caseNo: 1 });
  const snapshots = useRef(new Map<string, SessionSnapshot>());

  const go = (g: GroupFilter, id: string | undefined, replace = false) => {
    const next = new URLSearchParams();
    if (g !== 'all') next.set('group', g);
    if (id) next.set('id', id);
    setParams(next, { replace });
  };

  // Нет id (или он неизвестен) — берём случайную ЭКГ.
  useEffect(() => {
    if (!preset) go(group, pickRandom(pool)?.id, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, pool]);

  /** Новый случай: текущий уходит в историю, номер — следующий по счёту. */
  const startNew = (g: GroupFilter, id: string | undefined) => {
    if (preset) setPast((p) => [...p, { id: preset.id, round, caseNo, group }].slice(-50));
    go(g, id);
    setRound(++seq.current.round);
    setCaseNo(++seq.current.caseNo);
  };
  const nextCase = () => startNew(group, pickRandom(pool, preset?.id)?.id);
  const changeGroup = (g: GroupFilter) => {
    const p = g === 'all' ? PRESETS : PRESETS.filter((x) => x.group === g);
    startNew(g, pickRandom(p, preset?.id)?.id);
  };
  const prevCase = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast((p) => p.slice(0, -1));
    go(last.group, last.id);
    setRound(last.round);
    setCaseNo(last.caseNo);
  };
  const sessionKey = preset ? `${preset.id}-${round}` : '';

  const chipOptions = [
    { value: 'all' as GroupFilter, label: 'Все', count: PRESETS.length },
    ...GROUPS.map((g) => ({ value: g as GroupFilter, label: GROUP_LABEL[g], count: PRESETS.filter((p) => p.group === g).length })).filter((o) => o.count > 0),
  ];
  const accuracy = trainer.totalSteps ? Math.round((trainer.correctSteps / trainer.totalSteps) * 100) : null;

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <PageHero
        compact
        eyebrow="Практика"
        title="Тренажёр расшифровки."
        lead="Случайная ЭКГ и семь шагов чек-листа: ритм, регулярность, ЧСС, ось, гипертрофии, блокады, ишемия. После каждого шага — мгновенная проверка и подсказка, куда смотреть."
        aside={
          <dl className={s.stats}>
            <div>
              <dt>Разобрано ЭКГ</dt>
              <dd className="num">{trainer.solved}</dd>
            </div>
            <div>
              <dt>Точность шагов</dt>
              <dd className="num">{accuracy === null ? '—' : `${accuracy}%`}</dd>
            </div>
          </dl>
        }
      />

      <div className={s.toolbar}>
        <FilterChips label="Раздел ЭКГ" value={group} onChange={changeGroup} options={chipOptions} />
      </div>

      {preset ? (
        <TrainerSession
          key={sessionKey}
          preset={preset}
          caseNo={caseNo}
          onNext={nextCase}
          canShuffle={pool.length > 1}
          onPrev={past.length ? prevCase : undefined}
          prevNo={past[past.length - 1]?.caseNo}
          snapshot={snapshots.current.get(sessionKey)}
          onSnapshot={(snap) => snapshots.current.set(sessionKey, snap)}
        />
      ) : (
        <div className={s.empty} aria-busy="true">
          Подбираем ЭКГ…
        </div>
      )}
    </main>
  );
}

// ───────────────────────── Сессия одной ЭКГ ─────────────────────────

function TrainerSession({
  preset,
  caseNo,
  onNext,
  canShuffle,
  onPrev,
  prevNo,
  snapshot,
  onSnapshot,
}: {
  preset: Preset;
  caseNo: number;
  onNext: () => void;
  canShuffle: boolean;
  onPrev?: () => void;
  prevNo?: number;
  snapshot?: SessionSnapshot;
  onSnapshot: (s: SessionSnapshot) => void;
}) {
  const m = preset.meta;
  const recordTrainer = useProgress((st) => st.recordTrainer);
  const [stepIdx, setStepIdx] = useState(snapshot?.stepIdx ?? 0);
  const [answers, setAnswers] = useState<Answers>(snapshot?.answers ?? emptyAnswers);
  const [results, setResults] = useState<Array<StepResult | null>>(() => snapshot?.results ?? STEPS.map(() => null));
  const [stripLead, setStripLead] = useState<LeadName>(snapshot?.stripLead ?? 'II');
  const onSnapshotRef = useRef(onSnapshot);
  onSnapshotRef.current = onSnapshot;
  useEffect(() => {
    onSnapshotRef.current({ stepIdx, answers, results, stripLead });
  }, [stepIdx, answers, results, stripLead]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const reduceMotion = useReducedMotion();
  // В двухколоночном режиме колонка ЭКГ ≈ 700 px — принудительно классическая сетка 3×4.
  const wide = useMedia('(min-width: 600px)');

  const finished = stepIdx >= STEPS.length;
  const step = STEPS[Math.min(stepIdx, STEPS.length - 1)];
  const result = finished ? null : results[stepIdx];
  const score = results.filter((r) => r?.ok).length;
  /** Разбор шага на этой ЭКГ: пункты с числами + пометки на плёнке и в отведениях. */
  const explain = useMemo(() => (result ? explainStep(step.id, preset) : null), [result, step.id, preset]);
  const ecgRef = useRef<HTMLElement>(null);

  // После проверки полоса ритма переключается на отведение, где нарисованы пометки разбора.
  useEffect(() => {
    if (explain) setStripLead(explain.lead);
    else setStripLead((l) => (l === 'II' || l === 'V1' || (finished && l === preset.keyLeads[0]) ? l : 'II'));
  }, [explain, finished, preset]);

  /** «Показать на ЭКГ»: прокрутить к первой пометке и мягко мигнуть всеми. */
  const showOnEcg = () => {
    const root = ecgRef.current;
    if (!root || !explain) return;
    const nums = [...explain.marks.map((m) => m.n), ...explain.cells.map((c) => c.n)];
    const el = root.querySelector(`[data-explain-n="${Math.min(...nums)}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const visible = r.top >= 64 && r.bottom <= window.innerHeight - 8;
    el.scrollIntoView({ block: visible ? 'nearest' : 'center', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    root.querySelectorAll('[data-explain-n]').forEach((m) =>
      m.animate?.([{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], { duration: 560, iterations: 2, easing: 'ease-in-out', delay: visible ? 0 : 350 }),
    );
  };

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [stepIdx]);

  // После проверки показываем вердикт (он под длинным списком вариантов).
  useEffect(() => {
    if (result) liveRef.current?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [result, reduceMotion]);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setAnswers((a) => ({ ...a, [k]: v }));

  const check = () => {
    if (finished || result || !isAnswered(step.id, answers)) return;
    setResults((rs) => rs.map((r, i) => (i === stepIdx ? evaluate(step.id, m, answers) : r)));
  };
  const advance = () => {
    if (finished) return;
    if (stepIdx === STEPS.length - 1) {
      recordTrainer(results.filter((r) => r?.ok).length, STEPS.length);
    }
    setStepIdx((i) => i + 1);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (result) advance();
    else check();
  };

  // Горячие клавиши: 1–9 — вариант ответа; Enter на варианте — проверить / дальше.
  const onFormKey = (e: ReactKeyboardEvent<HTMLFormElement>) => {
    const t = e.target as HTMLElement;
    if (e.key === 'Enter' && t.dataset.option !== undefined) {
      e.preventDefault();
      if (result) advance();
      else check();
      return;
    }
    if (t.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || result) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1 || n > 9) return;
    const map: Partial<Record<StepId, { key: keyof Answers; opts: typeof SOURCE_OPTIONS; multi?: boolean }>> = {
      source: { key: 'source', opts: SOURCE_OPTIONS },
      regular: { key: 'regular', opts: REGULAR_OPTIONS },
      axis: { key: 'axis', opts: AXIS_OPTIONS },
      hypertrophy: { key: 'hypertrophy', opts: HYPERTROPHY_OPTIONS, multi: true },
      blocks: { key: 'blocks', opts: BLOCK_OPTIONS, multi: true },
      ischemia: { key: 'ischKind', opts: ISCH_KIND_OPTIONS },
    };
    const cfg = map[step.id];
    const opt = cfg?.opts[n - 1];
    if (!cfg || !opt) return;
    e.preventDefault();
    set(cfg.key, toggleOption(answers[cfg.key] as string[], opt.value, !!cfg.multi, [NONE]) as never);
  };

  // Подсветка отведений: во время шага — «смотрим сюда», после разбора — ответ.
  const highlight: LeadHighlight[] = useMemo(() => {
    if (finished) return presetHighlight(preset);
    if (explain?.cells.length) return explainHighlight(explain);
    return step.focus.length ? [{ leads: step.focus, tone: 'focus', label: 'Смотрим' }] : [];
  }, [finished, step, preset, explain]);

  const stripLeads: LeadName[] = Array.from(
    new Set<LeadName>(['II', 'V1', ...(explain ? [explain.lead] : []), ...(finished ? preset.keyLeads.slice(0, 1) : [])]),
  );
  const marks = explain && stripLead === explain.lead ? explain.marks : [];
  const pad = explainPad(marks);

  return (
    <div className={s.workspace}>
      <section className={s.ecgCol} aria-label="ЭКГ" ref={ecgRef}>
        <div className={s.ecgHead}>
          <div className={s.ecgHeadText}>
            <span className={s.caseTag}>ЭКГ · случай {caseNo}</span>
            {finished && <span className={s.caseTitle}>{preset.title}</span>}
          </div>
          <div className={s.ecgActions}>
            {onPrev && (
              <Button variant="secondary" icon={<ArrowCounterClockwise />} onClick={onPrev} title={prevNo ? `Вернуться к случаю ${prevNo} — с вашими ответами` : undefined}>
                Прошлая ЭКГ
              </Button>
            )}
            {!finished && canShuffle && (
              <Button variant="secondary" icon={<Shuffle />} onClick={onNext}>
                Другая ЭКГ
              </Button>
            )}
          </div>
        </div>
        <Ecg12Lead
          preset={preset}
          rhythmStrip={false}
          layout={wide ? 'grid' : 'auto'}
          revealTitle={finished}
          highlight={highlight}
          hideNote
          ariaLabel={finished ? `12-канальная ЭКГ: ${preset.title}.` : '12-канальная ЭКГ для расшифровки.'}
        />
        <div className={s.stripHead}>
          <h2 className={s.stripTitle}>Длинная полоса ритма</h2>
          <SegmentedControl
            size="sm"
            label="Отведение полосы ритма"
            value={stripLead}
            onChange={setStripLead}
            options={stripLeads.map((l) => ({ value: l, label: l }))}
          />
        </div>
        <EcgStrip
          preset={preset}
          lead={stripLead}
          duration={10}
          labels={finished}
          padTop={pad.top}
          padBottom={pad.bottom}
          overlay={marks.length ? (g) => <ExplainMarks g={g} marks={marks} /> : undefined}
          className={s.strip}
          ariaLabel={`Полоса ритма, отведение ${stripLead}, 10 с.`}
        />
      </section>

      <section className={s.panel} aria-labelledby="trainer-step-title">
        <StepRail results={results} current={stepIdx} />

        {!finished ? (
          <form onSubmit={onSubmit} onKeyDown={onFormKey} className={s.stepForm} noValidate>
            <div className={s.stepHead}>
              <span className={s.stepNo}>
                Шаг {stepIdx + 1} из {STEPS.length}
              </span>
              <h2 id="trainer-step-title" ref={headingRef} tabIndex={-1} className={s.stepTitle}>
                {step.title}
              </h2>
              <p id="trainer-step-q" className={s.question}>
                {step.question}
              </p>
              {step.multi && <p className={s.hintLine}>Можно выбрать несколько вариантов.</p>}
            </div>

            <StepBody stepId={step.id} answers={answers} set={set} checked={!!result} preset={preset} />

            <div aria-live="polite" className={s.live} ref={liveRef}>
              {result && <StepVerdict result={result} rule={step.where} explain={explain} onShow={showOnEcg} />}
            </div>

            <div className={s.actions}>
              <Button type="submit" size="lg" disabled={!result && !isAnswered(step.id, answers)} iconRight={result ? <ArrowRight /> : undefined} className={s.primary}>
                {result ? (stepIdx === STEPS.length - 1 ? 'Итоги' : 'Следующий шаг') : 'Проверить'}
              </Button>
              <span className={s.kbd} aria-hidden="true">
                <kbd>1</kbd>–<kbd>9</kbd> выбор · <kbd>Enter</kbd> {result ? 'дальше' : 'проверить'}
              </span>
            </div>
          </form>
        ) : (
          <Summary preset={preset} results={results} score={score} onNext={onNext} headingRef={headingRef} />
        )}

        {!finished && results.some(Boolean) && <Protocol results={results} />}
      </section>
    </div>
  );
}

// ───────────────────────── Тело шага ─────────────────────────

function StepBody({
  stepId,
  answers,
  set,
  checked,
  preset,
}: {
  stepId: StepId;
  answers: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  checked: boolean;
  preset: Preset;
}) {
  const m = preset.meta;
  const common = { checked, labelledBy: 'trainer-step-q' };
  switch (stepId) {
    case 'source':
      return <OptionGroup {...common} options={SOURCE_OPTIONS} columns={2} value={answers.source} onChange={(v) => set('source', v)} correct={correctValues('source', m)} />;
    case 'regular':
      return <OptionGroup {...common} options={REGULAR_OPTIONS} size="lg" value={answers.regular} onChange={(v) => set('regular', v)} correct={correctValues('regular', m)} />;
    case 'axis':
      return <OptionGroup {...common} options={AXIS_OPTIONS} columns={2} value={answers.axis} onChange={(v) => set('axis', v)} correct={correctValues('axis', m)} />;
    case 'hypertrophy':
      return (
        <OptionGroup
          {...common}
          multi
          exclusive={[NONE]}
          options={HYPERTROPHY_OPTIONS}
          value={answers.hypertrophy}
          onChange={(v) => set('hypertrophy', v)}
          correct={correctValues('hypertrophy', m)}
        />
      );
    case 'blocks':
      return (
        <OptionGroup
          {...common}
          multi
          exclusive={[NONE]}
          options={BLOCK_OPTIONS}
          columns={2}
          value={answers.blocks}
          onChange={(v) => set('blocks', v)}
          correct={correctValues('blocks', m)}
        />
      );
    case 'hr':
      return <HrInput answers={answers} set={set} checked={checked} preset={preset} />;
    case 'ischemia':
      return (
        <div className={s.subStack}>
          <OptionGroup {...common} options={ISCH_KIND_OPTIONS} value={answers.ischKind} onChange={(v) => set('ischKind', v)} correct={correctValues('ischemia', m)} />
          {answers.ischKind[0] === 'mi' && (
            <>
              <fieldset className={s.subQ}>
                <legend id="trainer-mi-stage">Стадия инфаркта</legend>
                <OptionGroup
                  checked={checked}
                  labelledBy="trainer-mi-stage"
                  options={MI_STAGE_OPTIONS}
                  columns={2}
                  numbered={false}
                  value={answers.miStage}
                  onChange={(v) => set('miStage', v)}
                  correct={correctValues('miStage', m)}
                />
              </fieldset>
              <fieldset className={s.subQ}>
                <legend id="trainer-mi-loc">Локализация</legend>
                <OptionGroup
                  checked={checked}
                  labelledBy="trainer-mi-loc"
                  options={MI_LOC_OPTIONS}
                  numbered={false}
                  value={answers.miLoc}
                  onChange={(v) => set('miLoc', v)}
                  correct={correctValues('miLoc', m)}
                />
              </fieldset>
            </>
          )}
        </div>
      );
  }
}

function HrInput({
  answers,
  set,
  checked,
  preset,
}: {
  answers: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  checked: boolean;
  preset: Preset;
}) {
  return (
    <div className={s.subStack}>
      <label className={s.hrField}>
        <span className={s.hrLabel}>ЧСС, в минуту</span>
        <span className={s.hrRow}>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]*"
            className={`${s.hrInput} num`}
            placeholder="например, 75"
            value={answers.hrValue}
            disabled={checked}
            onChange={(e) => {
              set('hrValue', e.target.value.replace(/[^\d.,]/g, '').slice(0, 4));
              set('hrCat', null);
            }}
            aria-describedby="trainer-hr-help"
          />
          <span className={s.hrUnit}>в мин</span>
        </span>
        <span id="trainer-hr-help" className={s.hintLine}>
          ЧСС = 60 / R-R. При 25 мм/с: 300 / число больших клеток между R-R.
        </span>
      </label>
      <div className={s.orLine}>
        <span>или выберите диапазон</span>
      </div>
      <OptionGroup
        checked={checked}
        label="Диапазон ЧСС"
        options={HR_CATS.map((c) => ({ value: c.value, label: `${c.label} в мин`, hint: c.hint }))}
        columns={2}
        numbered={false}
        value={answers.hrCat ? [answers.hrCat] : []}
        onChange={(v) => {
          set('hrCat', (v[0] as Answers['hrCat']) ?? null);
          set('hrValue', '');
        }}
        correct={answers.hrCat ? correctValues('hr', preset.meta) : []}
      />
    </div>
  );
}

// ───────────────────────── Результаты ─────────────────────────

/** Подсветка отведений по разбору: рамка + метка «номер пункта · что здесь видно». */
function explainHighlight(e: Explanation): LeadHighlight[] {
  const LABEL = { direct: 'Здесь видно', reciprocal: 'Зеркально', focus: 'Смотрим сюда' } as const;
  const out: LeadHighlight[] = [];
  for (const tone of ['direct', 'reciprocal', 'focus'] as const) {
    const cells = e.cells.filter((c) => c.tone === tone);
    if (!cells.length) continue;
    const tags: NonNullable<LeadHighlight['tags']> = {};
    for (const c of cells) tags[c.lead] ??= { n: c.n, text: c.tag };
    out.push({ leads: [...new Set(cells.map((c) => c.lead))], tone, label: LABEL[tone], tags });
  }
  return out;
}

function StepVerdict({ result, rule, explain, onShow }: { result: StepResult; rule: string; explain: Explanation | null; onShow: () => void }) {
  const detailed = !!result.parts && result.parts.length > 1;
  const canShow = !!explain && explain.marks.length + explain.cells.length > 0;
  return (
    <Verdict kind={result.ok ? 'right' : 'wrong'} title={result.ok ? (result.near ? 'Засчитано, но можно точнее' : 'Верно') : 'Неверно'}>
      {detailed ? (
        <ul className={s.parts}>
          {result.parts!.map((p) => (
            <li key={p.label}>
              {p.ok ? <CheckCircle size={16} weight="fill" className={s.okIcon} role="img" aria-hidden={false} aria-label="верно" /> : <XCircle size={16} weight="fill" className={s.badIcon} role="img" aria-hidden={false} aria-label="неверно" />}
              <span>
                <strong>{p.label}:</strong> {p.ok ? p.your : `${p.your} → правильно: ${p.correct}`}
              </span>
            </li>
          ))}
        </ul>
      ) : result.ok ? (
        <p className={s.answerLine}>
          <strong>{result.correct}</strong>
        </p>
      ) : (
        <p className={s.answerLine}>
          <span className={s.yours}>Вы: {result.your}</span>
          <strong>Правильно: {result.correct}</strong>
        </p>
      )}
      {result.near && result.note && <p>{result.note}</p>}

      {explain && explain.items.length > 0 && (
        <div className={s.explain}>
          <span className={s.explainHead}>{canShow ? 'Смотрите на ЭКГ — номера совпадают с пометками:' : 'Почему так:'}</span>
          <ol className={s.explainList}>
            {explain.items.map((t, i) => (
              <li key={i}>
                <span className={s.explainNum} aria-hidden="true">
                  {i + 1}
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          {canShow && (
            <Button type="button" variant="secondary" size="sm" icon={<Crosshair weight="bold" />} onClick={onShow} className={s.showBtn}>
              Показать на ЭКГ
            </Button>
          )}
        </div>
      )}

      <details className={s.rule}>
        <summary>Общее правило</summary>
        <p>{rule}</p>
        {!result.near && result.note && <p>{result.note}</p>}
      </details>
    </Verdict>
  );
}

function StepRail({ results, current }: { results: Array<StepResult | null>; current: number }) {
  return (
    <ol className={s.rail} aria-label="Шаги разбора">
      {STEPS.map((st, i) => {
        const r = results[i];
        const state = r ? (r.ok ? s.railOk : s.railBad) : i === current ? s.railCur : '';
        const status = r ? (r.ok ? 'верно' : 'неверно') : i === current ? 'текущий шаг' : 'впереди';
        return (
          <li key={st.id} className={`${s.railItem} ${state}`} aria-current={i === current ? 'step' : undefined}>
            <span className={s.railDot} aria-hidden="true">
              {r ? r.ok ? <CheckCircle weight="fill" /> : <XCircle weight="fill" /> : i + 1}
            </span>
            <span className="visually-hidden">
              Шаг {i + 1}, {st.title}: {status}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Protocol({ results }: { results: Array<StepResult | null> }) {
  return (
    <div className={s.protocol}>
      <h3 className={s.protocolTitle}>Ваш протокол</h3>
      <ul className={s.protocolList}>
        {STEPS.map((st, i) => {
          const r = results[i];
          if (!r) return null;
          return (
            <li key={st.id}>
              {r.ok ? <CheckCircle size={18} weight="fill" className={s.okIcon} role="img" aria-hidden={false} aria-label="верно" /> : <XCircle size={18} weight="fill" className={s.badIcon} role="img" aria-hidden={false} aria-label="неверно" />}
              <span className={s.protocolStep}>{st.title}</span>
              <span className={s.protocolAns}>{r.ok ? r.correct : r.your}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Summary({
  preset,
  results,
  score,
  onNext,
  headingRef,
}: {
  preset: Preset;
  results: Array<StepResult | null>;
  score: number;
  onNext: () => void;
  headingRef: RefObject<HTMLHeadingElement>;
}) {
  const m = preset.meta;
  const total = STEPS.length;
  const msg = score === total ? 'Безупречно — все шаги верны.' : score >= total - 2 ? 'Хорошо! Посмотрите разбор ошибок ниже.' : 'Есть над чем поработать — сверьтесь с разбором.';
  return (
    <div className={s.summary} aria-live="polite">
      <div className={s.scoreRow}>
        <ProgressRing value={score / total} size={72} stroke={7} label={`Верно ${score} из ${total} шагов`} />
        <div>
          <h2 id="trainer-step-title" ref={headingRef} tabIndex={-1} className={s.score}>
            <span className="num">{score}</span> из <span className="num">{total}</span> шагов верно
          </h2>
          <p className={s.scoreMsg}>{msg}</p>
        </div>
      </div>

      <div className={s.reveal}>
        <span className={s.groupBadge}>{GROUP_LABEL[preset.group]}</span>
        <h3 className={s.revealTitle}>{preset.title}</h3>
        {preset.summary && <p className={s.revealSum}>{preset.summary}</p>}
      </div>

      <div className={s.conclusion}>
        <div className={s.conclusionLabel}>Заключение</div>
        <p>{m.conclusion}</p>
      </div>

      {m.findings.length > 0 && (
        <div>
          <h3 className={s.h3}>Ключевые находки</h3>
          <ul className={s.findings}>
            {m.findings.map((f, i) => (
              <li key={i}>
                <CheckCircle size={18} weight="fill" aria-hidden="true" className={s.findIcon} />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className={s.h3}>Разбор по шагам</h3>
        <ul className={s.review}>
          {STEPS.map((st, i) => {
            const r = results[i];
            if (!r) return null;
            return (
              <li key={st.id} className={r.ok ? s.revOk : s.revBad}>
                <span className={s.revIcon}>
                  {r.ok ? <CheckCircle size={20} weight="fill" role="img" aria-hidden={false} aria-label="верно" /> : <XCircle size={20} weight="fill" role="img" aria-hidden={false} aria-label="неверно" />}
                </span>
                <span className={s.revText}>
                  <span className={s.revStep}>
                    {i + 1}. {st.title}
                  </span>
                  <span>Правильно: {r.correct}</span>
                  {!r.ok && <span className={s.revYour}>Ваш ответ: {r.your}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={s.summaryActions}>
        <Button size="lg" icon={<Shuffle />} onClick={onNext} className={s.primary}>
          Следующая ЭКГ
        </Button>
        <Button variant="ghost" to={`/atlas/${preset.id}`} icon={<BookOpenText />}>
          Открыть в атласе
        </Button>
      </div>
    </div>
  );
}
