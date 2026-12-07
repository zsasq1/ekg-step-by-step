import { BookOpen, CheckCircle, Heartbeat, Lightbulb, Siren, Sparkle, WarningCircle } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import s from './Callout.module.css';

export type CalloutKind = 'norm' | 'important' | 'mnemonic' | 'tip' | 'source' | 'danger' | 'why';

const META: Record<CalloutKind, { title: string; Icon: typeof CheckCircle }> = {
  norm: { title: 'Норма', Icon: CheckCircle },
  important: { title: 'Важно', Icon: WarningCircle },
  mnemonic: { title: 'Как запомнить', Icon: Sparkle },
  tip: { title: 'Подсказка', Icon: Lightbulb },
  source: { title: 'В чек-листе', Icon: BookOpen },
  danger: { title: 'Угроза жизни', Icon: Siren },
  why: { title: 'Почему так', Icon: Heartbeat },
};

interface Props {
  kind?: CalloutKind;
  title?: ReactNode;
  children: ReactNode;
}

/** Выноска: норма / важно / мнемоника / подсказка / «в чек-листе» / угроза жизни / «почему так». */
export function Callout({ kind = 'tip', title, children }: Props) {
  const { title: t, Icon } = META[kind];
  return (
    <aside className={`${s.root} ${s[kind]}`}>
      <div className={s.head}>
        <Icon size={20} weight="fill" aria-hidden="true" className={s.icon} />
        <span className={s.title}>{title ?? t}</span>
      </div>
      <div className={s.body}>{children}</div>
    </aside>
  );
}
