import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import s from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'ghost' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

interface Common {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
  children?: ReactNode;
  className?: string;
}

type ButtonProps = Common & ComponentPropsWithoutRef<'button'> & { to?: undefined };
type LinkProps = Common & { to: string; 'aria-label'?: string };

/** Кнопка-«пилюля» в стиле Apple. С `to` рендерится как ссылка роутера. */
export function Button(props: ButtonProps | LinkProps) {
  const { variant = 'primary', size = 'md', icon, iconRight, children, className = '' } = props;
  const cls = `${s.btn} ${s[variant]} ${s[size]} ${className}`;
  const inner = (
    <>
      {icon && <span className={s.icon} aria-hidden="true">{icon}</span>}
      {children && <span>{children}</span>}
      {iconRight && <span className={s.icon} aria-hidden="true">{iconRight}</span>}
    </>
  );
  if (props.to !== undefined) {
    return (
      <Link to={props.to} className={cls} aria-label={props['aria-label']}>
        {inner}
      </Link>
    );
  }
  const { variant: _v, size: _s, icon: _i, iconRight: _ir, className: _c, children: _ch, to: _to, ...rest } = props as ButtonProps;
  return (
    <button type="button" {...rest} className={cls}>
      {inner}
    </button>
  );
}
