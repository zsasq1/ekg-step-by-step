import { ArrowClockwise, ArrowRight, BookOpen, CheckCircle, Exam, ListChecks, X, XCircle } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ModuleIcon } from '../components/layout/ModuleIcon';
import { OptionGroup, sameSet, toggleOption } from '../components/practice/OptionGroup';
import { PageHero } from '../components/practice/PageHero';
import { Verdict } from '../components/practice/Verdict';
import { Button } from '../components/ui/Button';
import { ProgressRing } from '../components/ui/ProgressRing';
import { COURSE } from '../content/course';
import { QUIZ_BANK, bankByTopic, type BankQuestion, type TopicId } from '../content/quiz-bank';
import { useProgress } from '../store/progress';
import s from './Quiz.module.css';

type Topic = TopicId | 'all';
const QUIZ_LEN = 10;

const asArr = (c: number | number[]) => (Array.isArray(c) ? c : [c]);
const correctOf = (q: BankQuestion) => asArr(q.correct).map(String);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 1 вопрос, 2 вопроса, 5 вопросов. */
const plural = (n: number, forms: [string, string, string]) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  return forms[a > 10 && a < 20 ? 2 : b > 1 && b < 5 ? 1 : b === 1 ? 0 : 2];
};
const Q_FORMS: [string, string, string] = ['вопрос', 'вопроса', 'вопросов'];

const topicTitle = (t: Topic) => (t === 'all' ? 'Все темы' : COURSE.find((m) => m.id === t)?.title ?? t);
const sourceLabel = (q: BankQuestion) => [q.source === 'методичка' ? 'Методичка' : q.source === 'чек-лист' ? 'Чек-лист' : q.source === 'курс' ? 'Курс' : '', q.ref].filter(Boolean).join(', ');

interface Attempt {
  q: BankQuestion;
  picked: string[];
  ok: boolean;
}

export default function QuizPage() {
  const [topic, setTopic] = useState<Topic>('all');
  const [phase, setPhase] = useState<'setup' | 'run' | 'result'>('setup');
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const saveQuiz = useProgress((st) => st.saveQuiz);
  const quizResults = useProgress((st) => st.quiz);

  const start = (t: Topic = topic) => {
    setTopic(t);
    setQuestions(shuffle(bankByTopic(t)).slice(0, QUIZ_LEN));
    setAttempts([]);
    setPhase('run');
    window.scrollTo({ top: 0 });
  };
  const finish = (all: Attempt[]) => {
    setAttempts(all);
    saveQuiz(`bank-${topic}`, all.filter((a) => a.ok).length, all.length);
    setPhase('result');
    window.scrollTo({ top: 0 });
  };

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      {phase === 'setup' && (
        <Setup topic={topic} setTopic={setTopic} onStart={() => start()} results={quizResults} />
      )}
      {phase === 'run' && <Runner key={questions.map((q) => q.id).join()} topic={topic} questions={questions} onFinish={finish} onExit={() => setPhase('setup')} />}
      {phase === 'result' && <Result topic={topic} attempts={attempts} onAgain={() => start()} onChange={() => setPhase('setup')} />}
    </main>
  );
}

// ───────────────────────── Выбор темы ─────────────────────────

function Setup({
  topic,
  setTopic,
  onStart,
  results,
}: {
  topic: Topic;
  setTopic: (t: Topic) => void;
  onStart: () => void;
  results: Record<string, { correct: number; total: number }>;
}) {
  const fromM = QUIZ_BANK.filter((q) => q.id.startsWith('m-')).length;
  const tiles: Array<{ id: Topic; title: string; sub: string; icon: ReactNode }> = [
    { id: 'all', title: 'Все темы', sub: 'вопросы из всех модулей', icon: <Exam size={26} weight="duotone" aria-hidden="true" /> },
    ...COURSE.map((m) => ({
      id: m.id as TopicId,
      title: m.title,
      sub: `Модуль ${m.n}`,
      icon: <ModuleIcon name={m.icon} size={26} weight="duotone" />,
    })),
  ];
  const n = Math.min(QUIZ_LEN, bankByTopic(topic).length);
  return (
    <>
      <PageHero
        eyebrow="Практика"
        title="Тесты."
        lead={`${QUIZ_BANK.length} ${plural(QUIZ_BANK.length, Q_FORMS)} по всем модулям курса, из них ${fromM} — тестовые задания методички. Каждый раз — ${QUIZ_LEN} случайных ${plural(QUIZ_LEN, Q_FORMS)} с разбором ответа.`}
      />
      <section aria-labelledby="quiz-topic-title" className={s.setup}>
        <h2 id="quiz-topic-title" className={s.sectionTitle}>
          Выберите тему
        </h2>
        <div role="group" aria-labelledby="quiz-topic-title" className={s.tiles}>
          {tiles.map((t) => {
            const active = t.id === topic;
            const r = results[`bank-${t.id}`];
            const count = bankByTopic(t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                className={`${s.tile} ${active ? s.tileActive : ''}`}
                onClick={() => setTopic(t.id)}
                onDoubleClick={onStart}
              >
                <span className={s.tileIcon}>{t.icon}</span>
                <span className={s.tileText}>
                  <span className={s.tileSub}>{t.sub}</span>
                  <span className={s.tileTitle}>{t.title}</span>
                  <span className={s.tileMeta}>
                    <span className="num">{count}</span> {plural(count, Q_FORMS)}
                    {r && (
                      <>
                        {' · '}последний результат <span className="num">{r.correct}/{r.total}</span>
                      </>
                    )}
                  </span>
                </span>
                {r && <ProgressRing value={r.correct / r.total} size={30} label={`Последний результат: ${r.correct} из ${r.total}`} />}
              </button>
            );
          })}
        </div>
        <div className={s.startRow}>
          <Button size="lg" iconRight={<ArrowRight />} onClick={onStart}>
            Начать: {n} {plural(n, Q_FORMS)}
          </Button>
          <span className={s.startNote}>
            <ListChecks size={18} aria-hidden="true" /> Тема: {topicTitle(topic)}.
            <span className={s.kbdHint}>
              Клавиши <kbd>1</kbd>–<kbd>4</kbd> — выбор, <kbd>Enter</kbd> — проверить.
            </span>
          </span>
        </div>
      </section>
    </>
  );
}

// ───────────────────────── Прохождение ─────────────────────────

function Runner({
  topic,
  questions,
  onFinish,
  onExit,
}: {
  topic: Topic;
  questions: BankQuestion[];
  onFinish: (a: Attempt[]) => void;
  onExit: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const headRef = useRef<HTMLHeadingElement>(null);
  const reduce = useReducedMotion();
  const q = questions[idx];
  const multi = asArr(q.correct).length > 1;
  const ok = checked && sameSet(picked, correctOf(q));
  const last = idx === questions.length - 1;
  const score = attempts.filter((a) => a.ok).length;

  useEffect(() => {
    if (idx > 0) headRef.current?.focus({ preventScroll: true });
  }, [idx]);

  const check = () => {
    if (checked || !picked.length) return;
    setChecked(true);
    setAttempts((a) => [...a, { q, picked, ok: sameSet(picked, correctOf(q)) }]);
  };
  const next = () => {
    if (!checked) return;
    if (last) {
      onFinish(attempts);
      return;
    }
    setIdx((i) => i + 1);
    setPicked([]);
    setChecked(false);
  };
  const action = () => (checked ? next() : check());

  // Клавиатура: 1–9 — вариант, Enter — проверить/далее.
  const stateRef = useRef({ action, picked, checked, q, multi });
  stateRef.current = { action, picked, checked, q, multi };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      const st = stateRef.current;
      if (e.key === 'Enter') {
        const isOtherControl = (t.tagName === 'BUTTON' || t.tagName === 'A') && t.dataset.option === undefined;
        if (isOtherControl) return;
        e.preventDefault();
        st.action();
        return;
      }
      const n = Number(e.key);
      if (st.checked || !Number.isInteger(n) || n < 1 || n > st.q.options.length) return;
      e.preventDefault();
      setPicked((p) => toggleOption(p, String(n - 1), st.multi));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = (idx + (checked ? 1 : 0)) / questions.length;

  return (
    <div className={s.run}>
      <div className={s.runHead}>
        <div className={s.runMeta}>
          <span className={s.runTopic}>{topicTitle(topic)}</span>
          <span className={s.runCount}>
            Вопрос <span className="num">{idx + 1}</span> из <span className="num">{questions.length}</span>
            {attempts.length > 0 && (
              <>
                {' · '}верно <span className="num">{score}</span>
              </>
            )}
          </span>
        </div>
        <Button variant="ghost" icon={<X />} onClick={onExit}>
          Выйти
        </Button>
      </div>
      <div
        className={s.bar}
        role="progressbar"
        aria-label="Прогресс теста"
        aria-valuemin={0}
        aria-valuemax={questions.length}
        aria-valuenow={idx + (checked ? 1 : 0)}
      >
        <motion.span className={s.barFill} initial={false} animate={{ scaleX: progress }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 30 }} />
      </div>

      <motion.article
        key={q.id}
        className={s.card}
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        aria-labelledby={`q-${q.id}`}
      >
        {q.source && (
          <span className={`${s.srcBadge} ${q.id.startsWith('m-') ? s.srcMethod : ''}`}>
            <BookOpen size={14} aria-hidden="true" /> {q.id.startsWith('m-') ? `Тест из методички · ${q.ref}` : sourceLabel(q)}
          </span>
        )}
        <h2 id={`q-${q.id}`} ref={headRef} tabIndex={-1} className={s.question}>
          {q.q}
        </h2>
        {multi && <p className={s.multiHint}>Выберите все верные ответы.</p>}
        <OptionGroup
          options={q.options.map((o, i) => ({ value: String(i), label: o }))}
          value={picked}
          onChange={setPicked}
          multi={multi}
          checked={checked}
          correct={correctOf(q)}
          labelledBy={`q-${q.id}`}
          size="lg"
        />
        <div aria-live="polite" className={s.live}>
          {checked && (
            <Verdict kind={ok ? 'right' : 'wrong'}>
              {!ok && (
                <p>
                  <strong>Правильно: {correctOf(q).map((c) => q.options[Number(c)]).join('; ')}.</strong>
                </p>
              )}
              <p>{q.explain}</p>
              {q.source && <p className={s.verdictSrc}>Источник: {sourceLabel(q)}</p>}
            </Verdict>
          )}
        </div>
        <div className={s.actions}>
          <Button size="lg" onClick={action} disabled={!checked && !picked.length} iconRight={checked ? <ArrowRight /> : undefined} className={s.primary}>
            {checked ? (last ? 'Результат' : 'Далее') : 'Проверить'}
          </Button>
        </div>
      </motion.article>
    </div>
  );
}

// ───────────────────────── Результат ─────────────────────────

function Result({ topic, attempts, onAgain, onChange }: { topic: Topic; attempts: Attempt[]; onAgain: () => void; onChange: () => void }) {
  const score = attempts.filter((a) => a.ok).length;
  const total = attempts.length;
  const pct = total ? Math.round((score / total) * 100) : 0;
  const mistakes = attempts.filter((a) => !a.ok);
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headRef.current?.focus({ preventScroll: true }), []);
  const msg = useMemo(
    () =>
      pct === 100
        ? 'Безупречно!'
        : pct >= 80
          ? 'Отличный результат.'
          : pct >= 60
            ? 'Хорошо, но есть что повторить.'
            : topic === 'all'
              ? 'Стоит повторить уроки — разбор ошибок ниже подскажет, какие.'
              : 'Стоит вернуться к урокам этой темы.',
    [pct, topic],
  );

  return (
    <div className={s.result}>
      <section className={s.scoreCard} aria-labelledby="quiz-result-title">
        <ProgressRing value={score / Math.max(1, total)} size={112} stroke={10} label={`Верно ${score} из ${total}`} />
        <div className={s.scoreText}>
          <div className={s.runTopic}>{topicTitle(topic)}</div>
          <h1 id="quiz-result-title" ref={headRef} tabIndex={-1} className={s.scoreTitle}>
            <span className="num">{score}</span> из <span className="num">{total}</span>
          </h1>
          <p className={s.scoreMsg}>
            <span className="num">{pct}%</span> верных ответов. {msg}
          </p>
          <div className={s.scoreActions}>
            <Button size="lg" icon={<ArrowClockwise />} onClick={onAgain}>
              Ещё {Math.min(QUIZ_LEN, bankByTopic(topic).length)} {plural(Math.min(QUIZ_LEN, bankByTopic(topic).length), Q_FORMS)}
            </Button>
            <Button size="lg" variant="secondary" onClick={onChange}>
              Сменить тему
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="quiz-review-title" className={s.review}>
        <h2 id="quiz-review-title" className={s.sectionTitle}>
          {mistakes.length ? `Разбор ошибок (${mistakes.length})` : 'Ошибок нет'}
        </h2>
        {mistakes.length === 0 && <p className={s.scoreMsg}>Все ответы верны — можно взять другую тему или пройти тренажёр.</p>}
        <ol className={s.reviewList}>
          {mistakes.map(({ q, picked }) => (
            <li key={q.id} className={s.reviewItem}>
              <p className={s.reviewQ}>{q.q}</p>
              <div className={s.reviewRow}>
                <XCircle size={20} weight="fill" className={s.bad} aria-hidden="true" />
                <span>
                  <span className="visually-hidden">Ваш ответ: </span>
                  {picked.map((p) => q.options[Number(p)]).join('; ')}
                </span>
              </div>
              <div className={s.reviewRow}>
                <CheckCircle size={20} weight="fill" className={s.good} aria-hidden="true" />
                <span>
                  <span className="visually-hidden">Правильный ответ: </span>
                  <strong>{correctOf(q).map((c) => q.options[Number(c)]).join('; ')}</strong>
                </span>
              </div>
              <p className={s.reviewExplain}>{q.explain}</p>
              {q.source && <p className={s.verdictSrc}>Источник: {sourceLabel(q)}</p>}
            </li>
          ))}
        </ol>
        {attempts.some((a) => a.ok) && (
          <details className={s.correctList}>
            <summary>Верные ответы ({score})</summary>
            <ul>
              {attempts
                .filter((a) => a.ok)
                .map(({ q }) => (
                  <li key={q.id}>
                    <CheckCircle size={16} weight="fill" className={s.good} aria-hidden="true" /> <span>{q.q}</span>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
