import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Заглушка до появления в зоне видимости. */
  placeholder?: ReactNode;
  /** Запас вокруг вьюпорта. */
  rootMargin?: string;
  className?: string;
  style?: CSSProperties;
}

/** Монтирует содержимое, только когда блок приближается к экрану (ЭКГ-генерация не тормозит сетку атласа). */
export function LazyMount({ children, placeholder = null, rootMargin = '300px 0px', className, style }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown, rootMargin]);
  return (
    <div ref={ref} className={className} style={style}>
      {shown ? children : placeholder}
    </div>
  );
}
