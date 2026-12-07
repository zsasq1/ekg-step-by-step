import { Button } from '../components/ui/Button';

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} style={{ maxWidth: 680, margin: '0 auto', padding: '96px 24px', textAlign: 'center', outline: 'none' }}>
      <h1 style={{ fontSize: 'var(--fs-display)' }}>Изолиния.</h1>
      <p style={{ color: 'var(--text-2)', fontSize: 'var(--fs-lead)', margin: '12px 0 28px' }}>Такой страницы нет — но сердце курса бьётся дальше.</p>
      <Button to="/">На главную</Button>
    </main>
  );
}
