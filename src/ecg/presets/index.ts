/** Реестр всех пресетов ЭКГ. */
import type { Preset, PresetGroup } from '../model';
import { blockPresets } from './blocks';
import { hypertrophyPresets } from './hypertrophy';
import { ischemiaPresets } from './ischemia';
import { normalPresets } from './normal';
import { rhythmPresets } from './rhythm';

export const PRESETS: Preset[] = [...normalPresets, ...rhythmPresets, ...blockPresets, ...hypertrophyPresets, ...ischemiaPresets];

const byId = new Map(PRESETS.map((p) => [p.id, p]));

export function getPreset(id: string): Preset {
  const p = byId.get(id);
  if (!p) throw new Error(`ЭКГ-пресет «${id}» не найден`);
  return p;
}

export const hasPreset = (id: string) => byId.has(id);

export const GROUP_LABEL: Record<PresetGroup, string> = {
  norm: 'Норма и ЭОС',
  rhythm: 'Нарушения ритма',
  conduction: 'Нарушения проводимости',
  hypertrophy: 'Гипертрофии',
  ischemia: 'ИБС и инфаркт',
};

export const presetsByGroup = (g: PresetGroup) => PRESETS.filter((p) => p.group === g);
