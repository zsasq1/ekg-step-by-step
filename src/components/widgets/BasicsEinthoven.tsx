/**
 * Проверка закона Эйнтховена на «живой» ЭКГ: I и III складываются и накладываются на II.
 */
import { useMemo, useState } from 'react';
import { getPreset } from '../../ecg';
import { fmtNum, qrsAmplitudes } from '../../ecg/measure';
import { EcgStrip, type StripGeometry } from '../ecg/EcgStrip';
import { MM_PER_MV } from '../ecg/paper';
import { Toggle } from '../ui/Toggle';
import s from './BasicsEinthoven.module.css';

const RANGE: [number, number] = [-0.4, 1.3];
const DUR = 4;
const START = 0.3;

function sumPath(g: StripGeometry) {
  const a = g.rec.trace('I');
  const b = g.rec.trace('III');
  const fs = g.rec.fs;
  const i0 = Math.max(0, Math.floor(g.t0 * fs));
  const i1 = Math.min(a.length - 1, Math.ceil(g.t1 * fs));
  let d = '';
  for (let i = i0; i <= i1; i += 2) {
    const x = g.x(i / fs);
    const y = g.y(a[i] + b[i]);
    d += (i === i0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d;
}

export function BasicsEinthoven() {
  const preset = getPreset('normal');
  const [overlay, setOverlay] = useState(true);
  const r = useMemo(
    () => ({
      I: qrsAmplitudes(preset.morph, 'I').r * MM_PER_MV,
      II: qrsAmplitudes(preset.morph, 'II').r * MM_PER_MV,
      III: qrsAmplitudes(preset.morph, 'III').r * MM_PER_MV,
    }),
    [preset],
  );
  return (
    <div className={s.root}>
      <div className={s.head}>
        <div className={s.sum} aria-live="polite">
          <span className={`${s.eq} num`}>
            R<sub>I</sub> {fmtNum(r.I)} + R<sub>III</sub> {fmtNum(r.III)} = {fmtNum(r.I + r.III)} мм
          </span>
          <span>
            а R<sub>II</sub> = <span className="num">{fmtNum(r.II)}</span> мм
          </span>
        </div>
        <Toggle checked={overlay} onChange={setOverlay} label="Наложить I + III на II" />
      </div>
      <div className={s.strips}>
        <EcgStrip preset={preset} lead="I" duration={DUR} start={START} range={RANGE} hideNote />
        <EcgStrip preset={preset} lead="III" duration={DUR} start={START} range={RANGE} hideNote />
        <EcgStrip
          preset={preset}
          lead="II"
          duration={DUR}
          start={START}
          range={RANGE}
          hideNote
          ariaLabel={`Отведение II${overlay ? ' с наложенной суммой I + III: кривые совпадают' : ''}.`}
          overlay={(g) =>
            overlay ? (
              <g>
                <path d={sumPath(g)} fill="none" stroke="var(--accent)" strokeWidth={2.4} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                <text x={g.width - g.px(8)} y={g.px(16)} fontSize={g.px(12)} textAnchor="end" className={s.sumText}>
                  пунктир — I + III
                </text>
              </g>
            ) : null
          }
          caption="Сумма I и III (синий пунктир) точно ложится на кривую II — в каждый момент времени II = I + III."
        />
      </div>
    </div>
  );
}
