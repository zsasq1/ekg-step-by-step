import { Link } from 'react-router-dom';
import s from './Footer.module.css';

export function Footer() {
  return (
    <footer className={`${s.footer} no-print`}>
      <div className={s.inner}>
        <p className={s.disclaimer}>
          Учебный материал для студентов. Все ЭКГ на сайте — схематичные синтетические изображения, созданные для обучения; они не заменяют
          реальные записи и не предназначены для диагностики.
        </p>
        <p className={s.sources}>
          Источники: методическое пособие Кировского ГМУ «Пропедевтика внутренних болезней: кардиология», глава 4 «Анализ электрокардиограммы» —
          основной источник норм; «Чеклист по расшифровке ЭКГ» (@medstagram_1) — пометки «в чек-листе».
        </p>
        <nav className={s.links} aria-label="Ссылки в подвале">
          <Link to="/course">Курс</Link>
          <Link to="/trainer">Тренажёр</Link>
          <Link to="/quiz">Тесты</Link>
          <Link to="/atlas">Атлас</Link>
          <Link to="/cheatsheet">Шпаргалка</Link>
        </nav>
      </div>
    </footer>
  );
}
