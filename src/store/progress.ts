import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemePref = 'system' | 'light' | 'dark';
export type TraceStyle = 'paper' | 'monitor';

interface QuizResult {
  correct: number;
  total: number;
  at: number;
}

interface ProgressState {
  completed: Record<string, number>;
  quiz: Record<string, QuizResult>;
  trainer: { solved: number; correctSteps: number; totalSteps: number };
  theme: ThemePref;
  trace: TraceStyle;
  markCompleted: (lessonId: string, done?: boolean) => void;
  saveQuiz: (quizId: string, correct: number, total: number) => void;
  recordTrainer: (correctSteps: number, totalSteps: number) => void;
  setTheme: (t: ThemePref) => void;
  setTrace: (t: TraceStyle) => void;
  reset: () => void;
}

/** Прогресс обучения — хранится только в этом браузере (localStorage). */
export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      completed: {},
      quiz: {},
      trainer: { solved: 0, correctSteps: 0, totalSteps: 0 },
      theme: 'system',
      trace: 'paper',
      markCompleted: (id, done = true) =>
        set((s) => {
          const completed = { ...s.completed };
          if (done) completed[id] = Date.now();
          else delete completed[id];
          return { completed };
        }),
      saveQuiz: (id, correct, total) => set((s) => ({ quiz: { ...s.quiz, [id]: { correct, total, at: Date.now() } } })),
      recordTrainer: (c, t) =>
        set((s) => ({ trainer: { solved: s.trainer.solved + 1, correctSteps: s.trainer.correctSteps + c, totalSteps: s.trainer.totalSteps + t } })),
      setTheme: (theme) => set({ theme }),
      setTrace: (trace) => set({ trace }),
      reset: () => set({ completed: {}, quiz: {}, trainer: { solved: 0, correctSteps: 0, totalSteps: 0 } }),
    }),
    {
      name: 'ecg.progress',
      version: 1,
      storage: createJSONStorage(() => {
        try {
          const k = '__ecg_probe';
          localStorage.setItem(k, '1');
          localStorage.removeItem(k);
          return localStorage;
        } catch {
          const mem = new Map<string, string>();
          return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
        }
      }),
    },
  ),
);
