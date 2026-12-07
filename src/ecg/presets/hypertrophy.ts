/**
 * Пресеты: гипертрофии желудочков и дилатации предсердий (методичка, с. 104–107; чек-лист, стр. 7).
 */
import type { Preset, PresetMeta } from '../model';
import { sinus } from '../rhythm';

const base: Pick<PresetMeta, 'rhythmSource' | 'regular' | 'voltage' | 'blocks' | 'arrhythmias'> = {
  rhythmSource: 'sinus',
  regular: true,
  voltage: 'normal',
  blocks: [],
  arrhythmias: [],
};

export const hypertrophyPresets: Preset[] = [
  // ───────────────────────── Предсердия ─────────────────────────
  {
    id: 'p-pulmonale',
    title: 'Дилатация правого предсердия (P-pulmonale)',
    group: 'hypertrophy',
    summary: 'Высокий остроконечный P > 2,5 мм во II, III, aVF; ширина P не увеличена; в V1 преобладает положительная фаза.',
    morph: { axis: 80, pShape: 'pulmonale', pAmp: 0.38 },
    rhythm: sinus({ rate: 82, pr: 0.16 }),
    keyLeads: ['II', 'III', 'aVF', 'V1'],
    meta: {
      ...base,
      hr: [80, 84],
      axis: 'vertical',
      axisDeg: 80,
      hypertrophy: ['RA'],
      conclusion:
        'Ритм синусовый, правильный, ЧСС 82 в мин. Вертикальное положение ЭОС. Признаки гипертрофии (дилатации) правого предсердия — P-pulmonale.',
      findings: [
        'Во II, III, aVF зубец P высокий (2,7–3,7 мм, > 2,5 мм) и остроконечный',
        'Длительность P не увеличена — 0,09 с',
        'В V1 двухфазный P с преобладанием первой, положительной фазы',
        'QRS, ST и T не изменены',
      ],
    },
  },
  {
    id: 'p-mitrale',
    title: 'Дилатация левого предсердия (P-mitrale)',
    group: 'hypertrophy',
    summary: 'Широкий (0,13 с) двугорбый P в I, II, aVL; в V1 глубокая и широкая отрицательная фаза P.',
    morph: { axis: 40, pShape: 'mitrale', pAmp: 0.22 },
    rhythm: sinus({ rate: 76, pr: 0.2 }),
    keyLeads: ['II', 'I', 'aVL', 'V1'],
    meta: {
      ...base,
      hr: [74, 78],
      axis: 'normal',
      axisDeg: 40,
      hypertrophy: ['LA'],
      conclusion:
        'Ритм синусовый, правильный, ЧСС 76 в мин. Нормальное положение ЭОС. Признаки гипертрофии (дилатации) левого предсердия — P-mitrale.',
      findings: [
        'В I, II, aVL зубец P уширен до 0,13 с (> 0,10 с)',
        'Вершина P раздвоена — двугорбый P: второй горб (левое предсердие) запаздывает',
        'В V1 двухфазный P: вторая, отрицательная фаза глубокая и широкая',
        'Амплитуда P не увеличена; QRS, ST и T не изменены',
      ],
    },
  },

  // ───────────────────────── Желудочки ─────────────────────────
  {
    id: 'lvh',
    title: 'Гипертрофия левого желудочка',
    group: 'hypertrophy',
    summary: 'Высокий R в V5–V6, глубокий S в V1–V2: SV1 + RV5 ≈ 43 мм (> 35 мм), левограмма.',
    morph: { hypertrophy: ['LV'], axis: -10 },
    rhythm: sinus({ rate: 70, pr: 0.16 }),
    keyLeads: ['V5', 'V6', 'V1', 'V2'],
    meta: {
      ...base,
      hr: [68, 72],
      axis: 'left',
      axisDeg: -9,
      hypertrophy: ['LV'],
      conclusion:
        'Ритм синусовый, правильный, ЧСС 70 в мин. Отклонение ЭОС влево. Признаки гипертрофии левого желудочка (индекс Соколова–Лайона SV1 + RV5 = 43 мм).',
      findings: [
        'RV5 = 27 мм (> 25 мм), RV5 > RV4',
        'SV1 = 16 мм, SV2 = 19 мм: SV1 + RV5 = 43 мм (> 35 мм)',
        'ЭОС отклонена влево: RI > RII > RIII, SIII > RIII',
        'Переходная зона смещена вправо — R > S уже в V3',
        'ST и T не изменены (нет систолической перегрузки)',
      ],
    },
  },
  {
    id: 'lvh-strain',
    title: 'Гипертрофия левого желудочка с систолической перегрузкой',
    group: 'hypertrophy',
    summary: 'Признаки ГЛЖ + косонисходящая депрессия ST и отрицательный T в V5–V6, I, aVL.',
    morph: { hypertrophy: ['LV'], axis: -10, strain: true },
    rhythm: sinus({ rate: 78, pr: 0.16 }),
    keyLeads: ['V5', 'V6', 'I', 'aVL', 'V1'],
    meta: {
      ...base,
      hr: [76, 80],
      axis: 'left',
      axisDeg: -9,
      hypertrophy: ['LV'],
      conclusion:
        'Ритм синусовый, правильный, ЧСС 78 в мин. Отклонение ЭОС влево. Гипертрофия левого желудочка с систолической перегрузкой.',
      findings: [
        'RV5 = 27 мм, SV1 + RV5 = 43 мм (> 35 мм)',
        'В V5–V6, I, aVL косонисходящая депрессия ST и отрицательный асимметричный T',
        'Изменения ST-T — в отведениях с самым высоким R (над гипертрофированным ЛЖ)',
        'ЭОС отклонена влево',
      ],
    },
  },
  {
    id: 'rvh',
    title: 'Гипертрофия правого желудочка',
    group: 'hypertrophy',
    summary: 'В V1 R > S (RV1 ≈ 8,5 мм), глубокий S в V5–V6, правограмма: RV1 + SV6 ≈ 13 мм (> 10,5 мм).',
    // в I — rS вместо Qr (ложный «патологический Q»); R − S сохранена
    morph: { hypertrophy: ['RV'], axis: 115, leadOverrides: { I: { qrs: [{ a: 0.15, c: 0.016, w1: 0.007, w2: 0.006 }, { a: -0.52, c: 0.042, w1: 0.011, w2: 0.013 }] } } },
    rhythm: sinus({ rate: 80, pr: 0.16 }),
    keyLeads: ['V1', 'V2', 'V5', 'V6'],
    meta: {
      ...base,
      hr: [78, 82],
      axis: 'right',
      axisDeg: 115,
      hypertrophy: ['RV'],
      conclusion:
        'Ритм синусовый, правильный, ЧСС 80 в мин. Отклонение ЭОС вправо. Признаки гипертрофии правого желудочка (RV1 = 8,5 мм, RV1 + SV6 = 13 мм).',
      findings: [
        'В V1 высокий R (8,5 мм > 7 мм), R > S',
        'В V5–V6 глубокий S: RV1 + SV6 ≈ 13 мм (> 10,5 мм)',
        'ЭОС отклонена вправо: RIII > RII > RI, SI > RI',
        'Переходная зона смещена влево — R ≈ S в V3–V6',
      ],
    },
  },
];
