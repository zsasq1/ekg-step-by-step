import { CheckCircle, Info, XCircle } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import s from './Verdict.module.css';

export type VerdictKind = 'right' | 'wrong' | 'info';

interface Props {
  kind: VerdictKind;
  title?: ReactNode;
  children?: ReactNode;
}

const META = {
  right: { Icon: CheckCircle, title: 'Верно' },
  wrong: { Icon: XCircle, title: 'Неверно' },
  info: { Icon: Info, title: 'Разбор' },
} as const;

/** Результат проверки: иконка + текст + цвет (никогда только цвет). Контейнер aria-live — снаружи. */
export function Verdict({ kind, title, children }: Props) {
  const reduce = useReducedMotion();
  const { Icon, title: t } = META[kind];
  return (
    <motion.div
      className={`${s.root} ${s[kind]}`}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={s.head}>
        <Icon size={22} weight="fill" aria-hidden="true" className={s.icon} />
        <strong className={s.title}>{title ?? t}</strong>
      </div>
      {children && <div className={s.body}>{children}</div>}
    </motion.div>
  );
}
