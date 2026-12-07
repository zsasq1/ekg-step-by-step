/** Тренажёр работает с любым набором пресетов: «идеальный» ответ засчитывается на всех 7 шагах. */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../ecg/presets';
import type { PresetMeta } from '../../ecg/model';
import { STEPS, correctValues, emptyAnswers, evaluate, isAnswered, ischKindOf, type Answers } from './trainer';
import { classifyMILocalization, metaRows } from '../../content/labels';

function perfect(m: PresetMeta): Answers {
  const a = emptyAnswers();
  a.source = correctValues('source', m);
  a.regular = correctValues('regular', m);
  a.hrValue = String(Math.round((m.hr[0] + m.hr[1]) / 2));
  a.axis = correctValues('axis', m);
  a.hypertrophy = correctValues('hypertrophy', m);
  a.blocks = correctValues('blocks', m);
  a.ischKind = [ischKindOf(m)];
  a.miStage = correctValues('miStage', m);
  a.miLoc = correctValues('miLoc', m);
  if (m.mi && !a.miLoc.length) a.miLoc = ['inferior'];
  return a;
}

describe.each(PRESETS.map((p) => [p.id, p] as const))('тренажёр: %s', (_id, p) => {
  it('идеальный ответ верен на всех шагах', () => {
    const a = perfect(p.meta);
    for (const st of STEPS) {
      expect(isAnswered(st.id, a), st.id).toBe(true);
      expect(evaluate(st.id, p.meta, a).ok, st.id).toBe(true);
    }
  });
  it('локализация ИМ распознаётся', () => {
    if (!p.meta.mi) return;
    expect(classifyMILocalization(p.meta.mi.localization, p.meta.mi.leads)).not.toBeNull();
  });
  it('таблица свойств строится', () => {
    expect(metaRows(p.meta).length).toBeGreaterThan(5);
  });
});

describe('проверка шагов', () => {
  const m = PRESETS[0].meta;
  it('неверный водитель ритма не засчитывается', () => {
    const a = emptyAnswers();
    a.source = [m.rhythmSource === 'sinus' ? 'af' : 'sinus'];
    expect(evaluate('source', m, a).ok).toBe(false);
  });
  it('ЧСС далеко от правильной — неверно', () => {
    const a = emptyAnswers();
    a.hrValue = String(m.hr[1] + 60);
    expect(evaluate('hr', m, a).ok).toBe(false);
  });
  it('«нет» в мультивыборе — только при пустом списке', () => {
    const a = emptyAnswers();
    a.blocks = ['none', 'AV1'];
    expect(evaluate('blocks', { ...m, blocks: [] }, a).ok).toBe(false);
  });
  it('классификация локализации по ключевым словам', () => {
    expect(classifyMILocalization('нижняя (диафрагмальная) стенка')?.id).toBe('inferior');
    expect(classifyMILocalization('передне-перегородочная область')?.id).toBe('anteroseptal');
    expect(classifyMILocalization('передне-боковая область')?.id).toBe('anterolateral');
    expect(classifyMILocalization('боковая стенка')?.id).toBe('lateral');
    expect(classifyMILocalization('передняя стенка')?.id).toBe('anterior');
    expect(classifyMILocalization('???', ['II', 'III', 'aVF'])?.id).toBe('inferior');
  });
});
