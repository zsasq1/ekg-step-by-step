import type { ReactNode } from 'react';
import s from './Tile.module.css';

interface Props {
  tone?: 'light' | 'alt' | 'dark';
  className?: string;
  children: ReactNode;
  as?: 'div' | 'article' | 'section';
}

/** Плитка с крупным скруглением (bento). */
export function Tile({ tone = 'alt', className = '', children, as: As = 'div' }: Props) {
  return <As className={`${s.tile} ${s[tone]} ${className}`}>{children}</As>;
}
