/** Целостность банка вопросов. */
import { describe, expect, it } from 'vitest';
import { COURSE } from '../../content/course';
import { QUIZ_BANK, TOPIC_IDS } from '../../content/quiz-bank';

describe('банк вопросов', () => {
  it('id уникальны, темы — модули курса', () => {
    const ids = QUIZ_BANK.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const modules = COURSE.map((m) => m.id);
    for (const t of TOPIC_IDS) expect(modules).toContain(t);
    for (const q of QUIZ_BANK) expect(TOPIC_IDS).toContain(q.topic);
  });
  it('правильные ответы в пределах вариантов, у каждого есть разбор', () => {
    for (const q of QUIZ_BANK) {
      const c = Array.isArray(q.correct) ? q.correct : [q.correct];
      expect(c.length, q.id).toBeGreaterThan(0);
      for (const i of c) expect(i < q.options.length && i >= 0, q.id).toBe(true);
      expect(q.explain.length, q.id).toBeGreaterThan(10);
    }
  });
  it('ключ методички: № 17 → 3, № 20 → 2', () => {
    expect(QUIZ_BANK.find((q) => q.id === 'm-17')!.correct).toBe(2);
    expect(QUIZ_BANK.find((q) => q.id === 'm-20')!.correct).toBe(1);
  });
  it('в каждом модуле ≥ 5 вопросов', () => {
    for (const t of TOPIC_IDS) expect(QUIZ_BANK.filter((q) => q.topic === t).length, t).toBeGreaterThanOrEqual(5);
  });
});
