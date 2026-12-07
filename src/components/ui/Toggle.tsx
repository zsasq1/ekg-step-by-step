import s from './Toggle.module.css';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hideLabel?: boolean;
}

/** Переключатель iOS (role="switch"). */
export function Toggle({ checked, onChange, label, hideLabel }: Props) {
  return (
    <label className={s.root}>
      <button type="button" role="switch" aria-checked={checked} className={`${s.track} ${checked ? s.on : ''}`} onClick={() => onChange(!checked)}>
        <span className={s.knob} />
        {hideLabel && <span className="visually-hidden">{label}</span>}
      </button>
      {!hideLabel && <span className={s.text}>{label}</span>}
    </label>
  );
}
