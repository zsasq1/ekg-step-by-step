/** Знак бренда: розовый скруглённый квадрат с комплексом PQRST. */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--heart)" />
      <path d="M3 17h5.5l1.6-3 1.6 3h1.3l1.5 3 2.6-14 2.4 11.5 1-2h1.6l1.7-3 2 3H29" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
