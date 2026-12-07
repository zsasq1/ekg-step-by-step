import { ArrowClockwise, CheckCircle, XCircle } from '@phosphor-icons/react';
import { useMemo, useState, type ReactNode } from 'react';
import { useProgress } from '../../store/progress';
import { Button } from './Button';
import s from './MiniQuiz.module.css';

export interface QuizQuestion {
  /** Текст вопроса. */
  q: ReactNode;
  /** Варианты ответа. */
  options: ReactNode[];
  /** Индекс(ы) правильного ответа. Несколько — режим «выберите все верные». */
  correct: number | number[];
  /** Объяснение, показывается после ответа. */
  explain?: ReactNode;
  /** Необязательная иллюстрация (например, <EcgStrip/>). */
  media?: ReactNode;
}

interface Props {
  /** Уникальный id (для сохранения результата). */
  id: string;
  title?: string;
  questions: QuizQuestion[];
}

const asArr = (c: number | number[]) => (Array.isArray(c) ? c : [c]);

/** Мини-тест в конце урока: мгновенная проверка + объяснение. */
export function MiniQuiz({ id, title = 'Проверьте себя', questions }: Props) {
  const saveQuiz = useProgress((st) => st.saveQuiz);
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const score = useMemo(
    () =>
      questions.reduce((acc, qq, i) => {
        if (!checked[i]) return acc;
        const a = [...(answers[i] ?? [])].sort().join();
        return acc + (a === [...asArr(qq.correct)].sort().join() ? 1 : 0);
      }, 0),
    [answers, checked, questions],
  );
  const done = Object.keys(checked).length === questions.length;

  const toggle = (i: number, j: number, multi: boolean) => {
    if (checked[i]) return;
    setAnswers((prev) => {
      const cur = prev[i] ?? [];
      const next = multi ? (cur.includes(j) ? cur.filter((x) => x !== j) : [...cur, j]) : [j];
      return { ...prev, [i]: next };
    });
    if (!multi) check(i, [j]);
  };
  const check = (i: number, a?: number[]) => {
    setChecked((prev) => {
      const next = { ...prev, [i]: true };
      if (Object.keys(next).length === questions.length) {
        const all = questions.reduce((acc, qq, k) => {
          const ans = k === i && a ? a : answers[k] ?? [];
          return acc + ([...ans].sort().join() === [...asArr(qq.correct)].sort().join() ? 1 : 0);
        }, 0);
        saveQuiz(id, all, questions.length);
      }
      return next;
    });
  };
  const reset = () => {
    setAnswers({});
    setChecked({});
  };

  return (
    <section className={s.root} aria-labelledby={`${id}-title`}>
      <div className={s.header}>
        <h2 id={`${id}-title`} className={s.title}>
          {title}
        </h2>
        <span className={s.counter} aria-live="polite">
          {Object.keys(checked).length ? `${score} из ${questions.length}` : `${questions.length} вопр.`}
        </span>
      </div>
      <ol className={s.list}>
        {questions.map((qq, i) => {
          const multi = asArr(qq.correct).length > 1;
          const isChecked = !!checked[i];
          const chosen = answers[i] ?? [];
          const right = isChecked && [...chosen].sort().join() === [...asArr(qq.correct)].sort().join();
          return (
            <li key={i} className={s.item}>
              <div className={s.q} id={`${id}-q${i}`}>
                {qq.q}
              </div>
              {multi && <div className={s.hint}>Выберите все верные ответы</div>}
              {qq.media && <div className={s.media}>{qq.media}</div>}
              <div className={s.options} role="group" aria-labelledby={`${id}-q${i}`}>
                {qq.options.map((o, j) => {
                  const isCorrect = asArr(qq.correct).includes(j);
                  const picked = chosen.includes(j);
                  const state = isChecked ? (isCorrect ? s.correct : picked ? s.wrong : s.dim) : picked ? s.picked : '';
                  return (
                    <button
                      key={j}
                      type="button"
                      // один ответ — обычная кнопка (нажатие сразу проверяет), несколько — флажки
                      role={multi ? 'checkbox' : undefined}
                      aria-checked={multi ? picked : undefined}
                      aria-pressed={multi ? undefined : picked}
                      // aria-disabled, а не disabled: фокус остаётся на нажатой кнопке
                      aria-disabled={isChecked || undefined}
                      className={`${s.option} ${state}`}
                      onClick={() => !isChecked && toggle(i, j, multi)}
                    >
                      <span className={s.marker} aria-hidden="true">
                        {isChecked && isCorrect ? <CheckCircle weight="fill" /> : isChecked && picked ? <XCircle weight="fill" /> : String.fromCharCode(1040 + j)}
                      </span>
                      <span>{o}</span>
                    </button>
                  );
                })}
              </div>
              {multi && !isChecked && (
                <Button size="sm" onClick={() => check(i)} disabled={!chosen.length}>
                  Проверить
                </Button>
              )}
              {isChecked && (
                <div className={`${s.feedback} ${right ? s.fbRight : s.fbWrong}`} role="status">
                  <strong>{right ? 'Верно.' : 'Не совсем.'}</strong> {qq.explain}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {done && (
        <div className={s.footer}>
          <p className={s.result}>
            Результат: <strong className="num">{score}</strong> из <span className="num">{questions.length}</span>
            {score === questions.length ? ' — отлично!' : ''}
          </p>
          <Button variant="secondary" size="sm" icon={<ArrowClockwise />} onClick={reset}>
            Пройти ещё раз
          </Button>
        </div>
      )}
    </section>
  );
}
