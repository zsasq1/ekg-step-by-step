# MASTER — дизайн-система и контракт разработки «ЭКГ. Шаг за шагом»

Единый документ для всех, кто пишет код сайта (включая субагентов). Читать целиком перед началом работы.

## 1. Продукт
Интерактивный курс для студентов-медиков: пошагово научиться читать ЭКГ. Источник истины по содержанию —
`content-src/methodichka-ch4.md` (методичка Кировского ГМУ, гл. 4, с. 87–129), `content-src/checklist.md` (расшифровка
рукописного чек-листа, пометки ✍︎) и `content-src/discrepancies.md`. **Не выдумывать** медицинские факты, которых нет в
источниках; если нужно общее известное пояснение («почему так») — писать его осторожно и без новых чисел.

**Числа норм** — только через `src/content/norms.ts` (`<Norm k="pq" inline />`, `<NormTable keys={[…]} />`). Основное
значение — методичка, пометка «в чек-листе: …» выводится автоматически. Если нужной нормы нет в `NORMS` — не правь
`norms.ts`, а напиши число прямо в тексте со ссылкой `<Src page={N} />` и сообщи об этом в отчёте.

## 2. Визуальный стиль — Apple (Minimalism & Swiss)
- Цвета только через CSS-переменные из `src/styles/tokens.css` (никаких сырых hex в компонентах, кроме SVG-иллюстраций
  сердца, где допустимы `var(--heart)`, `var(--accent)`, `var(--wave-*)`).
  - Поверхности: `--bg`, `--bg-alt` (#F5F5F7), `--bg-elevated`, `--fill`, `--fill-strong`, `--separator`.
  - Текст: `--text`, `--text-2`, `--text-3`. Ссылки в тексте — `--accent-text`.
  - Акценты: `--accent` (#0071E3), `--heart` (#FF2D55), статусы `--success/-text/-bg`, `--warning…`, `--danger…`.
  - Элементы ЭКГ: `--wave-p`, `--wave-pq`, `--wave-qrs`, `--wave-st`, `--wave-t`, `--wave-qt`, `--wave-rr` — для полос, линий и фигур. Текст подписей — только `--wave-*-text` (или `waveText(color)` из `EcgStrip`): яркие цвета на бумаге дают 1,5–2,9:1.
  - Белый текст — только на `--accent-fill` / `--heart-fill` (≥ 4,5:1 в обеих темах), не на `--accent` / `--heart`.
- Тёмная тема работает автоматически через токены — проверяй, что нигде не зашит белый/чёрный.
- Типографика: `--fs-h2`, `--fs-h3`, `--fs-body` (17px), `--fs-small`, `--fs-caption`; заголовки 700, tracking
  `--tracking-heading`. Числа и измерения — класс `.num` (tabular-nums).
- Формы: карточки `--r-lg` (18px), крупные плитки `--r-xl` (28px), кнопки-пилюли `--r-pill`. Почти без теней —
  глубина за счёт фона `--bg-alt` / `--bg-elevated`.
- Отступы — шкала `--s-1…--s-10` (4/8). Колонка чтения `--w-read`.
- Иконки — только `@phosphor-icons/react` (weight `regular`/`bold`/`duotone`), никаких эмодзи.
- Движение — `motion/react`, пружины/`--ease-out`; всегда учитывать `useReducedMotion()`; анимируем только transform/opacity.

## 3. Доступность (обязательно)
- Каждый интерактив управляется клавиатурой; у перетаскивания есть альтернатива — кнопки/стрелки/слайдер (WCAG 2.2).
- Цели касания ≥ 44×44 px, промежуток ≥ 8 px. `:focus-visible` не убирать: глобальное кольцо — `outline: 2px solid var(--accent)` с отступом 2 px; внутри контейнеров с `overflow: hidden` — `outline-offset: -3px`. Не перебивать его `box-shadow`.
- Иконки Phosphor по умолчанию скрыты от скринридера (`IconContext` в `App.tsx`); значимой иконке — `role="img" aria-hidden={false} aria-label`.
- Готовые ответы в тестах — `aria-disabled`, а не `disabled` (фокус не должен теряться).
- Цвет никогда не единственный носитель смысла: всегда подпись/иконка.
- SVG-рисунки: `role="img"` + `aria-label` или `<title>`; кнопки-иконки — `aria-label`.
- Изменяющиеся результаты — `aria-live="polite"`.
- Ширина 375 px без горизонтальной прокрутки страницы (широкие плёнки сами прокручиваются внутри).

## 4. Архитектура
```
src/ecg/            движок (НЕ ПРАВИТЬ без согласования): model, leads, waveform, rhythm, measure, presets/*
src/components/ecg/ EcgStrip, Ecg12Lead, paper (+ Calipers — агент B)
src/components/ui/  Button, SegmentedControl, Toggle, Callout, Tile, ProgressRing, Reveal, MiniQuiz
src/components/lesson/LessonKit  Section, Sub, Lead, KeyIdea, Criteria, Norm, NormTable, Compare, Steps, Interactive, Src
src/components/widgets/  интерактивные виджеты уроков
src/content/        norms.ts, course.ts, lessons/<id>.tsx, quiz-bank.ts
src/pages/          Home, Course, Lesson, Trainer, Quiz, Atlas, CheatSheet, CaseStudy
src/store/progress  zustand: completed, quiz, trainer, theme, trace
```
CSS — CSS Modules рядом с компонентом (`X.module.css`). Глобальные стили не трогать.

## 5. Урок — шаблон (эталон: `src/content/lessons/waves.tsx`)
`export default function Lesson()` → фрагмент:
1. `<Lead>` — суть в 2–3 предложениях.
2. `<Section id title>` (id латиницей, попадает в оглавление) — механизм «почему так» (`<Callout kind="why">`).
3. `<Criteria title source items>` — ЭКГ-признаки по методичке; `<Norm k inline/>` для чисел.
4. Живая плёнка: `<EcgStrip preset lead duration highlight caption/>` или `<Ecg12Lead preset highlight caption/>`, или виджет
   в `<Interactive title hint>`.
5. `<Callout kind="important">` — «как не ошибиться»; `<Callout kind="mnemonic">` — запоминалки (из чек-листа);
   `<Callout kind="source">` — расхождения источников.
6. `<KeyIdea>` + `<NormTable keys>`.
7. `<MiniQuiz id="<lessonId>" questions={[…]} />` — 3–6 вопросов, у каждого `explain`. `correct` — индекс или массив индексов.

Текст — по-русски, простыми словами, но точно. Ссылки на страницы методички — `<Src page={N} />`.
Таблицы — обычный `<table>` (стили уже есть в LessonKit/global).

## 6. Движок ЭКГ — как пользоваться
- Пресет = `{ id, title, group, summary, morph, ectopic?, rhythm, keyLeads, duration?, seed?, meta }` (см. `src/ecg/model.ts`,
  образец — `src/ecg/presets/normal.ts`).
- `morph` (MorphParams): `axis`, `qrsScale`, `qrsDur`, `conduction` ('RBBB'|'iRBBB'|'LBBB'|'iLBBB'|'WPW'|'intraventricular'|…),
  `pShape` ('normal'|'pulmonale'|'mitrale'|'ectopic'|'retrograde'|'none'|'wide'), `pAmp`, `pDur`, `tAmp`, `qt`,
  `hypertrophy` ('LV'|'RV'), `strain`, `ischemia: IschemiaSpec[]`, `mi: MISpec`, `leadOverrides`.
- `rhythm` — построители из `src/ecg/rhythm.ts`: `sinus`, `atrialRhythm`, `junctional`, `idioventricular`, `sinusWithPause`,
  `saBlock`, `premature` (pattern из букв N/A/J/V/W), `avBlock1`, `wenckebach`, `mobitz2`, `completeBlock`, `afib`,
  `aflutter`, `svt`, `vt`, `vfib`, `vflutter`. Сигнатуры — в файле.
- `meta.hr` — [мин, макс] ЧСС желудочков; тест `presets.test.ts` проверяет, что фактическая ЧСС попадает в диапазон ±6,
  регулярность совпадает, есть `keyLeads` и `conclusion`. После добавления пресетов — `npx vitest run`.
- Компоненты принимают `preset` как id-строку **или** объект `Preset` (можно собрать прямо в уроке/виджете).
- `EcgStrip` props: `preset, lead, duration, start, speed (25|50), controls (['speed','play']), animate, highlight
  (WaveKey[]: 'P'|'PQseg'|'QRS'|'ST'|'T' — полосы; 'PQ'|'QT'|'RR' — скобки), highlightBeat, labels, calibration, range
  ([мВ, мВ]), seed, caption, hideNote, overlay((g: StripGeometry) => SVG), ariaLabel, onSpeedChange`.
  `StripGeometry`: `x(t)`, `y(mV)`, `tAt(x)`, `toMm(clientX, clientY)`, `px(n)` (CSS-px → мм; для текста/маркеров),
  `rec`, `width`, `height`, `baseline`, `speed`, `t0`, `t1`.
- `Ecg12Lead` props: `preset, seed, rhythmStrip, highlight: {leads, tone: 'direct'|'reciprocal'|'focus', label}[], caption,
  `zoomable` (по умолчанию да) — клик по отведению открывает `LeadViewer`: 10 с записи, калипер с выделением мышью, формулы и сравнение с нормами; `revealTitle={false}` скрывает название ЭКГ в просмотре (тренажёр до конца разбора).
  `LeadViewer` — как медиаплеер Telegram: плёнка вырастает из ячейки (`origin` → прямоугольник ячейки + её участок записи)
  и возвращается в неё при закрытии (пружина 0,42 / 0,35 с, без отскока); чёрный фон, тёмные токены только у элементов
  управления (`.chrome`), бумага — в теме сайта. Масштаб «крупно» ≈ 2,5 с на экране (как в ячейке), упирается в высоту сцены.
  Свайп вниз — закрыть (110 px или 0,5 px/мс), щипок / Ctrl + колесо / двойной клик — масштаб, ←/→ — отведение
  (с клавиатуры — без анимации), Esc — быстрое затухание. При reduced motion — только прозрачность.
  layout`.
- Разбор шага тренажёра: `explainStep(step, preset)` (`components/practice/explain.ts`) → 2–4 коротких пункта с числами
  этой записи + пометки. Номер пункта = номер пометки. На полосе ритма — `ExplainMarks` (overlay; «булавка» к точке
  над/под кривой, скобка под кривой; место даёт `EcgStrip padTop/padBottom` из `explainPad`), в 12 отведениях —
  `highlight[].tags` (пилюля «номер · текст», сверху или снизу ячейки — где свободно). Цвет пометок — `--accent-fill`.
  Вывод в пунктах — из `meta`, числа — из записи (тест `explain.test.ts`).
- Метки комплексов: `rec.beats[i].marks` (`pOn,pOff,qrsOn,qrsOff,rPeak,tOn,tPeak,tOff`), `rec.beats[i].label`.
- Измерения: `src/ecg/measure.ts` (`hrFromRR`, `hrFromBigSquares`, `classifyAxis`, `AXIS_LABEL`, `qrsAmplitudes`,
  `rrIntervals`, `isRegular`, `fmtSec`, `fmtNum`).

## 7. Правила совместной работы
- Правишь **только свои файлы**. Общие (движок, LessonKit, ui, norms.ts, course.ts, tokens, App, Lesson-страница) —
  не трогать; если без правки нельзя — опиши нужное изменение в отчёте.
- Ничего не устанавливать (`npm install` запрещён) — всё нужное уже есть.
- Перед сдачей: `npx tsc --noEmit` и `npx vitest run` без ошибок.
- Dev-сервер уже запущен на http://localhost:5199 — не запускать второй.
