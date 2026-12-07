import type { LeadHighlight } from '../ecg/Ecg12Lead';
import type { Preset } from '../../ecg/model';
import { ISCHEMIA_LABEL } from '../../content/labels';

/** Подсветка отведений «с ответом»: ИМ (прямые + реципрокные), ишемия или ключевые отведения пресета. */
export function presetHighlight(p: Preset): LeadHighlight[] {
  const m = p.meta;
  if (m.mi) {
    const h: LeadHighlight[] = [{ leads: m.mi.leads, tone: 'direct', label: 'Прямые признаки ИМ' }];
    if (m.mi.reciprocal?.length) h.push({ leads: m.mi.reciprocal, tone: 'reciprocal', label: 'Реципрокные изменения' });
    return h;
  }
  if (m.ischemia) return [{ leads: m.ischemia.leads, tone: 'direct', label: ISCHEMIA_LABEL[m.ischemia.type] }];
  return [{ leads: p.keyLeads, tone: 'focus', label: 'Ключевые отведения' }];
}
