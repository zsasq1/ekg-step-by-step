/**
 * AlgoVoltageLab — достаточный или сниженный вольтаж.
 * Переключатель «ЭКГ 1 / ЭКГ 2» (норма и снижение вольтажа), отведение I/II/III, вертикальный калипер для измерения R.
 * Таблица «ваш замер / по записи» заполняется по мере сверки; когда измерены все три отведения (или нажато «Показать расчёт»),
 * появляется проверка двух условий методички (Rmax > 5 мм, RI + RII + RIII > 15 мм).
 */
import { CheckCircle, Ruler, XCircle } from '@phosphor-icons/react';
import { useMemo, useRef, useState } from 'react';
import { generate, getPreset, qrsAmplitudes, type LimbLead } from '../../ecg';
import { LIMITS } from '../../content/norms';
import { fmtNum } from '../../ecg/measure';
import { Calipers } from '../ecg/Calipers';
import { SegmentedControl } from '../ui/SegmentedControl';
import a from './AlgoShared.module.css';

type Mode = 'normal' | 'low-voltage';
const LEADS: LimbLead[] = ['I', 'II', 'III'];
const mm1 = (x: number) => `${fmtNum(Math.round(x * 2) / 2, Number.isInteger(Math.round(x * 2) / 2) ? 0 : 1)} мм`;

export function AlgoVoltageLab() {
  const [mode, setMode] = useState<Mode>('normal');
  const [lead, setLead] = useState<LimbLead>('II');
  const [checked, setChecked] = useState<Partial<Record<string, number>>>({});
  const [revealed, setRevealed] = useState<Record<Mode, boolean>>({ normal: false, 'low-voltage': false });
  const measured = useRef(0);
  const preset = getPreset(mode);

  const { start, r } = useMemo(() => {
    const rec = generate(preset, { duration: 3 });
    const b = rec.beats.find((x) => (x.marks.pOn ?? -1) > 0.2)!;
    const r = Object.fromEntries(LEADS.map((l) => [l, qrsAmplitudes(preset.morph, l).r * 10])) as Record<LimbLead, number>;
    return { start: b.marks.pOn! - 0.12, r };
  }, [preset]);

  const rmax = Math.max(...LEADS.map((l) => r[l]));
  const sum = LEADS.reduce((acc, l) => acc + r[l], 0);
  const okMax = rmax > LIMITS.voltageRmaxMm;
  const okSum = sum > LIMITS.voltageSumMm;
  const key = `${mode}-${lead}`;
  const mine = checked[key];
  const reveal = revealed[mode];
  const done = LEADS.filter((l) => checked[`${mode}-${l}`] !== undefined).length;
  const complete = reveal || done === LEADS.length;

  return (
    <div className={a.stack}>
      <div className={a.row}>
        <SegmentedControl<Mode>
          label="ЭКГ"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'normal', label: 'ЭКГ 1' },
            { value: 'low-voltage', label: 'ЭКГ 2' },
          ]}
        />
        <SegmentedControl<LimbLead> label="Отведение" value={lead} onChange={setLead} options={LEADS.map((l) => ({ value: l, label: l }))} />
      </div>

      <Calipers
        key={key}
        preset={preset}
        lead={lead}
        start={start}
        duration={1.1}
        speed={50}
        time={false}
        vertical
        initialMv={[0, 0.3]}
        range={[-0.6, 1.4]}
        labels={false}
        onMeasure={(_, mv) => {
          measured.current = (mv ?? 0) * 10;
        }}
        ariaLabel={`${mode === 'normal' ? 'ЭКГ 1' : 'ЭКГ 2'}, отведение ${lead}, один комплекс. Измерьте высоту зубца R.`}
        caption="Одинаковый масштаб для обеих ЭКГ: 10 мм = 1 мВ. Поставьте одну линию на изолинию, другую — на вершину R."
      />

      <div className={a.row}>
        <button type="button" className={`${a.btn} ${a.primary}`} onClick={() => setChecked((c) => ({ ...c, [key]: measured.current }))}>
          <Ruler size={18} aria-hidden="true" /> Сверить мой замер R{lead}
        </button>
      </div>
      <div aria-live="polite">
        {mine !== undefined && (
          <div className={`${a.feedback} ${Math.abs(mine - r[lead]) <= 1 ? a.ok : a.bad}`}>
            {Math.abs(mine - r[lead]) <= 1 ? <CheckCircle size={22} weight="fill" aria-hidden="true" /> : <XCircle size={22} weight="fill" aria-hidden="true" />}
            <p>
              Ваш замер: <strong className="num">{mm1(mine)}</strong>, по записи R{lead} ≈ <strong className="num">{mm1(r[lead])}</strong>.{' '}
              {Math.abs(mine - r[lead]) <= 1 ? 'Точность до 1 мм — отлично.' : 'Высоту R меряют от изолинии (уровня PQ) до вершины R.'}
            </p>
          </div>
        )}
      </div>

      <div className={a.card}>
        <div className={a.tableWrap}>
          <table className={a.table}>
            <caption className="visually-hidden">R в стандартных отведениях: ваш замер и значение по записи</caption>
            <thead>
              <tr>
                <th scope="col">Отведение</th>
                <th scope="col">Ваш замер</th>
                <th scope="col">По записи</th>
              </tr>
            </thead>
            <tbody>
              {LEADS.map((l) => {
                const m = checked[`${mode}-${l}`];
                const show = m !== undefined || reveal;
                return (
                  <tr key={l} aria-current={l === lead ? 'true' : undefined} style={l === lead ? { fontWeight: 700 } : undefined}>
                    <td>R{l}</td>
                    <td>{m !== undefined ? mm1(m) : '—'}</td>
                    <td>{show ? mm1(r[l]) : '?'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {complete ? (
          <ul className={a.formula} aria-live="polite">
            <li>
              Rmax = <strong>{mm1(rmax)}</strong> {okMax ? '>' : '≤'} {LIMITS.voltageRmaxMm} мм —{' '}
              <span className={okMax ? a.badgeOk : a.badgeBad}>{okMax ? 'условие выполнено' : 'не выполнено'}</span>
            </li>
            <li>
              RI + RII + RIII = <strong>{mm1(sum)}</strong> {okSum ? '>' : '≤'} {LIMITS.voltageSumMm} мм —{' '}
              <span className={okSum ? a.badgeOk : a.badgeBad}>{okSum ? 'условие выполнено' : 'не выполнено'}</span>
            </li>
            <li>
              Вывод: <strong>{okMax && okSum ? 'вольтаж достаточный' : 'вольтаж снижен'}</strong>
              {okMax && okSum ? '.' : ' — нужно искать причину: диффузные изменения миокарда, эмфизема лёгких, выпотной перикардит.'}
            </li>
          </ul>
        ) : (
          <div className={a.spread} style={{ marginTop: 'var(--s-3)' }}>
            <p className={a.muted}>
              Измерено {done} из 3. Сверьте R во всех трёх отведениях — появится расчёт по двум условиям.
            </p>
            <button type="button" className={`${a.btn} ${a.ghost}`} onClick={() => setRevealed((v) => ({ ...v, [mode]: true }))}>
              Показать расчёт
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
