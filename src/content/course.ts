/**
 * Структура курса: модули → уроки. Тело урока — default export из ./lessons/<id>.tsx (ленивая загрузка).
 */
import type { ComponentType } from 'react';

export interface LessonMeta {
  id: string;
  title: string;
  /** Короткая подпись (1 строка). */
  summary: string;
  minutes: number;
  load: () => Promise<{ default: ComponentType }>;
}

export interface ModuleMeta {
  id: string;
  /** Номер модуля для отображения. */
  n: number;
  title: string;
  subtitle: string;
  /** Имя иконки Phosphor (см. ModuleIcon). */
  icon: 'Ruler' | 'ListNumbers' | 'Waveform' | 'Prohibit' | 'ArrowsOutLineHorizontal' | 'Heartbeat';
  lessons: LessonMeta[];
}

export const COURSE: ModuleMeta[] = [
  {
    id: 'basics',
    n: 1,
    title: 'Основы',
    subtitle: 'Плёнка, отведения, проводящая система и анатомия комплекса',
    icon: 'Ruler',
    lessons: [
      { id: 'paper', title: 'ЭКГ-плёнка', summary: 'Клетки, скорость 25 и 50 мм/с, калибровка 1 мВ = 10 мм', minutes: 8, load: () => import('./lessons/paper') },
      { id: 'leads', title: 'Электроды и 12 отведений', summary: 'Цвета электродов, V1–V6, треугольник Эйнтховена', minutes: 12, load: () => import('./lessons/leads') },
      { id: 'conduction', title: 'Проводящая система', summary: 'Откуда берутся зубцы: от синусового узла до Пуркинье', minutes: 10, load: () => import('./lessons/conduction') },
      { id: 'waves', title: 'Зубцы, интервалы и сегменты', summary: 'P, Q, R, S, T, PQ, QRS, ST, QT — что отражают и нормы', minutes: 15, load: () => import('./lessons/waves') },
    ],
  },
  {
    id: 'algorithm',
    n: 2,
    title: 'Алгоритм расшифровки',
    subtitle: 'Пошаговый план: ритм → ЧСС → вольтаж → ЭОС → зубцы и интервалы',
    icon: 'ListNumbers',
    lessons: [
      { id: 'algorithm', title: 'План расшифровки', summary: 'Порядок анализа по методичке и 7 вопросов чек-листа', minutes: 6, load: () => import('./lessons/algorithm') },
      { id: 'rhythm-source', title: 'Шаг 1. Ритм', summary: 'Водитель ритма и регулярность R-R', minutes: 10, load: () => import('./lessons/rhythm-source') },
      { id: 'heart-rate', title: 'Шаг 2. ЧСС', summary: '60/R-R, 300 и 600 по большим клеткам, нерегулярный ритм', minutes: 10, load: () => import('./lessons/heart-rate') },
      { id: 'voltage', title: 'Шаг 3. Вольтаж', summary: 'Когда вольтаж снижен и почему', minutes: 5, load: () => import('./lessons/voltage') },
      { id: 'axis', title: 'Шаг 4. Электрическая ось', summary: 'Визуальный и графический способы, интерактивное колесо', minutes: 15, load: () => import('./lessons/axis') },
      { id: 'intervals', title: 'Шаг 5. Зубцы и интервалы', summary: 'Измеряем калипером и делаем клиническую оценку', minutes: 12, load: () => import('./lessons/intervals') },
    ],
  },
  {
    id: 'arrhythmias',
    n: 3,
    title: 'Нарушения ритма',
    subtitle: 'Синусовые и эктопические ритмы, экстрасистолии, пароксизмы, фибрилляции',
    icon: 'Waveform',
    lessons: [
      { id: 'sinus-arrhythmias', title: 'Синусовые аритмии', summary: 'Тахикардия, брадикардия, синусовая аритмия, СССУ', minutes: 10, load: () => import('./lessons/sinus-arrhythmias') },
      { id: 'ectopic-rhythms', title: 'Эктопические ритмы', summary: 'Предсердный, узловой и идиовентрикулярный ритмы', minutes: 10, load: () => import('./lessons/ectopic-rhythms') },
      { id: 'extrasystoles', title: 'Экстрасистолия', summary: 'НЖЭ, узловая, ЖЭ, компенсаторная пауза, аллоритмии', minutes: 15, load: () => import('./lessons/extrasystoles') },
      { id: 'paroxysmal', title: 'Пароксизмальные тахикардии', summary: 'Наджелудочковая и желудочковая', minutes: 8, load: () => import('./lessons/paroxysmal') },
      { id: 'af-flutter', title: 'Фибрилляция и трепетание предсердий', summary: 'Волны f и F, формы ФП, проведение 2:1 и 4:1', minutes: 12, load: () => import('./lessons/af-flutter') },
      { id: 'vf', title: 'Фибрилляция и трепетание желудочков', summary: 'Состояния, угрожающие жизни', minutes: 6, load: () => import('./lessons/vf') },
    ],
  },
  {
    id: 'conduction-blocks',
    n: 4,
    title: 'Нарушения проводимости',
    subtitle: 'Блокады от синусового узла до волокон Пуркинье и предвозбуждение',
    icon: 'Prohibit',
    lessons: [
      { id: 'sa-block', title: 'СА- и внутрипредсердная блокада', summary: 'Выпадение PQRST, широкий расщеплённый P', minutes: 8, load: () => import('./lessons/sa-block') },
      { id: 'av-blocks', title: 'АВ-блокады', summary: 'I степень, Мобитц I и II, полная блокада', minutes: 15, load: () => import('./lessons/av-blocks') },
      { id: 'bundle-branch', title: 'Блокады ножек пучка Гиса', summary: 'Правая и левая, полная и неполная', minutes: 14, load: () => import('./lessons/bundle-branch') },
      { id: 'preexcitation', title: 'WPW и CLC', summary: 'Короткий PQ и Δ-волна', minutes: 7, load: () => import('./lessons/preexcitation') },
    ],
  },
  {
    id: 'hypertrophy',
    n: 5,
    title: 'Гипертрофии',
    subtitle: 'Предсердия и желудочки: на какие зубцы и отведения смотреть',
    icon: 'ArrowsOutLineHorizontal',
    lessons: [
      { id: 'atrial-enlargement', title: 'Предсердия: P-pulmonale и P-mitrale', summary: 'Зубец P во II и V1', minutes: 9, load: () => import('./lessons/atrial-enlargement') },
      { id: 'ventricular-hypertrophy', title: 'Желудочки: ГЛЖ и ГПЖ', summary: 'R и S в V1–V2 и V5–V6, индекс Соколова–Лайона', minutes: 12, load: () => import('./lessons/ventricular-hypertrophy') },
    ],
  },
  {
    id: 'ischemia',
    n: 6,
    title: 'ИБС и инфаркт миокарда',
    subtitle: 'Ишемия, повреждение, некроз: стадии, локализация, реципрокность',
    icon: 'Heartbeat',
    lessons: [
      { id: 'ischemia', title: 'Ишемия и стенокардия', summary: 'Сегмент ST и зубец T при ишемии', minutes: 12, load: () => import('./lessons/ischemia') },
      { id: 'mi-stages', title: 'Стадии инфаркта миокарда', summary: 'Острейшая → острая → подострая → рубцовая', minutes: 14, load: () => import('./lessons/mi-stages') },
      { id: 'mi-localization', title: 'Локализация ИМ', summary: 'Какие отведения — какая стенка, реципрокные изменения', minutes: 14, load: () => import('./lessons/mi-localization') },
      { id: 'non-q-mi', title: 'ИМ без зубца Q', summary: 'Субэндокардиальный и интрамуральный', minutes: 7, load: () => import('./lessons/non-q-mi') },
    ],
  },
];

export const ALL_LESSONS = COURSE.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));

export function findLesson(id: string) {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  if (i < 0) return null;
  return { lesson: ALL_LESSONS[i], prev: ALL_LESSONS[i - 1] ?? null, next: ALL_LESSONS[i + 1] ?? null, index: i };
}

export const TOTAL_MINUTES = ALL_LESSONS.reduce((s, l) => s + l.minutes, 0);
