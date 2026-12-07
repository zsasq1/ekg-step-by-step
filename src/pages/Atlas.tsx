import { ArrowLeft, ArrowRight, ArrowsLeftRight, CheckCircle, MagnifyingGlass, Shuffle, X } from '@phosphor-icons/react';
import { useId, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Ecg12Lead } from '../components/ecg/Ecg12Lead';
import { EcgStrip } from '../components/ecg/EcgStrip';
import { FilterChips } from '../components/practice/FilterChips';
import { presetHighlight } from '../components/practice/highlight';
import { LazyMount } from '../components/practice/LazyMount';
import { MetaTable } from '../components/practice/MetaTable';
import { PageHero } from '../components/practice/PageHero';
import { Button } from '../components/ui/Button';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import type { LeadName, Preset, PresetGroup } from '../ecg/model';
import { GROUP_LABEL, PRESETS, getPreset, hasPreset } from '../ecg/presets';
import s from './Atlas.module.css';

const GROUPS = Object.keys(GROUP_LABEL) as PresetGroup[];
type GroupFilter = 'all' | PresetGroup;

const normText = (t: string) => t.toLowerCase().replace(/ё/g, 'е');
const haystack = (p: Preset) => normText([p.title, p.summary ?? '', p.meta.conclusion, ...p.meta.findings, GROUP_LABEL[p.group]].join(' '));

export default function AtlasPage() {
  const { presetId } = useParams();
  return presetId ? <AtlasDetail key={presetId} id={presetId} /> : <AtlasList />;
}

// ───────────────────────── Список ─────────────────────────

function AtlasList() {
  const [params, setParams] = useSearchParams();
  const gp = params.get('group');
  const group: GroupFilter = gp && (GROUPS as string[]).includes(gp) ? (gp as PresetGroup) : 'all';
  const [query, setQuery] = useState(params.get('q') ?? '');
  const searchId = useId();

  const setGroup = (g: GroupFilter) => {
    const next = new URLSearchParams(params);
    if (g === 'all') next.delete('group');
    else next.set('group', g);
    setParams(next, { replace: true });
  };
  const onQuery = (v: string) => {
    setQuery(v);
    const next = new URLSearchParams(params);
    if (v.trim()) next.set('q', v);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  const index = useMemo(() => PRESETS.map((p) => ({ p, text: haystack(p) })), []);
  const words = normText(query).split(/\s+/).filter(Boolean);
  const found = index.filter(({ p, text }) => (group === 'all' || p.group === group) && words.every((w) => text.includes(w))).map((x) => x.p);

  const chips = [
    { value: 'all' as GroupFilter, label: 'Все', count: PRESETS.length },
    ...GROUPS.map((g) => ({ value: g as GroupFilter, label: GROUP_LABEL[g], count: PRESETS.filter((p) => p.group === g).length })).filter((c) => c.count > 0),
  ];

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <PageHero
        eyebrow="Практика"
        title="Атлас ЭКГ."
        lead={`${PRESETS.length} учебных ЭКГ — от нормы до инфаркта. Откройте любую: 12 отведений, ритмограмма, заключение, ключевые находки и сравнение с другой ЭКГ.`}
      />

      <div className={s.filters}>
        <div className={s.search}>
          <label htmlFor={searchId} className="visually-hidden">
            Поиск по атласу
          </label>
          <MagnifyingGlass size={20} aria-hidden="true" className={s.searchIcon} />
          <input
            id={searchId}
            type="search"
            className={s.searchInput}
            placeholder="Например, «Мобитц» или «V1»"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            autoComplete="off"
          />
          {query && (
            <button type="button" className={s.clear} onClick={() => onQuery('')} aria-label="Очистить поиск">
              <X size={16} weight="bold" aria-hidden="true" />
            </button>
          )}
        </div>
        <FilterChips label="Раздел атласа" value={group} onChange={setGroup} options={chips} />
      </div>

      <p className={s.count} aria-live="polite">
        {found.length === PRESETS.length ? `Все ЭКГ: ${found.length}` : `Найдено: ${found.length}`}
      </p>

      {found.length ? (
        <ul className={s.grid}>
          {found.map((p) => (
            <li key={p.id} className={s.cardItem}>
              <AtlasCard preset={p} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={s.empty}>
          <p className={s.emptyTitle}>Ничего не нашлось.</p>
          <p className={s.emptyText}>Попробуйте другое слово или сбросьте фильтры.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setQuery('');
              setParams(new URLSearchParams(), { replace: true });
            }}
          >
            Сбросить фильтры
          </Button>
        </div>
      )}
    </main>
  );
}

function AtlasCard({ preset: p }: { preset: Preset }) {
  const lead = p.keyLeads[0] ?? 'II';
  return (
    <Link to={`/atlas/${p.id}`} className={s.card}>
      <div className={s.cardStrip} aria-hidden="true">
        <LazyMount className={s.lazy} placeholder={<div className={s.stripPh} />}>
          <EcgStrip preset={p} lead={lead} duration={4} hideNote labels={false} calibration={false} className={s.mini} ariaLabel="" />
        </LazyMount>
      </div>
      <div className={s.cardBody}>
        <div className={s.cardMeta}>
          <span className={s.badge}>{GROUP_LABEL[p.group]}</span>
          <span className={s.cardLead}>отв. {lead}</span>
        </div>
        <h2 className={s.cardTitle}>{p.title}</h2>
        {p.summary && <p className={s.cardSum}>{p.summary}</p>}
      </div>
    </Link>
  );
}

// ───────────────────────── Карточка ЭКГ ─────────────────────────

function AtlasDetail({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const selectId = useId();

  if (!hasPreset(id)) return <UnknownPreset id={id} />;
  const p = getPreset(id);
  const cmpId = params.get('compare');
  const cmp = cmpId && cmpId !== id && hasPreset(cmpId) ? getPreset(cmpId) : null;
  const comparing = params.has('compare');
  const i = PRESETS.findIndex((x) => x.id === id);
  const prev = PRESETS[i - 1];
  const next = PRESETS[i + 1];

  const setCompare = (v: string | null) => {
    const nx = new URLSearchParams(params);
    if (v === null) nx.delete('compare');
    else nx.set('compare', v);
    setParams(nx, { replace: true });
  };

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <Link to="/atlas" className={s.back}>
        <ArrowLeft size={16} aria-hidden="true" /> Атлас
      </Link>

      <header className={s.detailHead}>
        <span className={s.badge}>{GROUP_LABEL[p.group]}</span>
        <h1 className={s.detailTitle}>{p.title}</h1>
        {p.summary && <p className={s.detailSum}>{p.summary}</p>}
        <div className={s.detailActions}>
          <Button to={`/trainer?id=${encodeURIComponent(p.id)}`} iconRight={<ArrowRight />}>
            Разобрать в тренажёре
          </Button>
          <Button variant="secondary" icon={<ArrowsLeftRight />} onClick={() => setCompare(comparing ? null : '')} aria-expanded={comparing} aria-controls="atlas-compare">
            {comparing ? 'Скрыть сравнение' : 'Сравнить'}
          </Button>
        </div>
      </header>

      <PresetView preset={p} />

      <section id="atlas-compare" className={s.compare} hidden={!comparing} aria-labelledby="atlas-compare-title">
        <h2 id="atlas-compare-title" className={s.h2}>
          Сравнение
        </h2>
        <div className={s.compareBar}>
          <label htmlFor={selectId} className={s.selectLabel}>
            Сравнить с
          </label>
          <select id={selectId} className={s.select} value={cmp?.id ?? ''} onChange={(e) => setCompare(e.target.value)}>
            <option value="">— выберите ЭКГ —</option>
            {GROUPS.map((g) => {
              const list = PRESETS.filter((x) => x.group === g && x.id !== p.id);
              if (!list.length) return null;
              return (
                <optgroup key={g} label={GROUP_LABEL[g]}>
                  {list.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          {cmp && (
            <Link to={`/atlas/${cmp.id}`} className={s.cmpLink}>
              Открыть «{cmp.title}»
            </Link>
          )}
        </div>
        {comparing && cmp && (
          <div className={s.compareBody}>
            <CompareBlock tag="A" preset={p} />
            <CompareBlock tag="B" preset={cmp} />
            <div className={s.panel}>
              <MetaTable meta={p.meta} compare={cmp.meta} titles={[`A · ${p.title}`, `B · ${cmp.title}`]} caption="Чем отличаются" />
            </div>
          </div>
        )}
        {comparing && !cmp && <p className={s.muted}>Выберите вторую ЭКГ — она появится под первой, а различия будут отмечены в таблице.</p>}
      </section>

      <nav className={s.pager} aria-label="Соседние ЭКГ атласа">
        {prev ? (
          <Link to={`/atlas/${prev.id}`} className={s.pageCard}>
            <span className={s.pageDir}>
              <ArrowLeft size={14} aria-hidden="true" /> Предыдущая
            </span>
            <span className={s.pageTitle}>{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/atlas/${next.id}`} className={`${s.pageCard} ${s.pageNext}`}>
            <span className={s.pageDir}>
              Следующая <ArrowRight size={14} aria-hidden="true" />
            </span>
            <span className={s.pageTitle}>{next.title}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}

function PresetView({ preset: p }: { preset: Preset }) {
  const leads = Array.from(new Set<LeadName>([...p.keyLeads, 'II'])).slice(0, 4);
  const [lead, setLead] = useState<LeadName>(leads[0]);
  return (
    <>
      <section className={s.panel} aria-label="12-канальная ЭКГ">
        <Ecg12Lead preset={p} rhythmStrip={false} highlight={presetHighlight(p)} />
      </section>

      <section className={s.panel} aria-labelledby="atlas-strip-title">
        <div className={s.stripHead}>
          <h2 id="atlas-strip-title" className={s.h3}>
            Ритмограмма
          </h2>
          {leads.length > 1 && (
            <SegmentedControl size="sm" label="Отведение ритмограммы" value={lead} onChange={setLead} options={leads.map((l) => ({ value: l, label: l }))} />
          )}
        </div>
        <EcgStrip preset={p} lead={lead} duration={10} controls={['speed', 'play']} className={s.strip} />
      </section>

      <div className={s.infoGrid}>
        <section className={s.panel} aria-labelledby="atlas-concl-title">
          <h2 id="atlas-concl-title" className={s.h3}>
            Заключение
          </h2>
          <p className={s.conclusion}>{p.meta.conclusion}</p>
          {p.meta.findings.length > 0 && (
            <>
              <h3 className={s.h4}>Ключевые находки</h3>
              <ul className={s.findings}>
                {p.meta.findings.map((f, i) => (
                  <li key={i}>
                    <CheckCircle size={18} weight="fill" aria-hidden="true" className={s.findIcon} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section className={s.panel} aria-label="Характеристики ЭКГ">
          <MetaTable meta={p.meta} />
        </section>
      </div>
    </>
  );
}

function CompareBlock({ tag, preset: p }: { tag: string; preset: Preset }) {
  return (
    <section className={s.panel} aria-label={`ЭКГ ${tag}: ${p.title}`}>
      <div className={s.cmpHead}>
        <span className={s.cmpTag} aria-hidden="true">
          {tag}
        </span>
        <div>
          <h3 className={s.h3}>{p.title}</h3>
          <p className={s.muted}>{p.meta.conclusion}</p>
        </div>
      </div>
      <Ecg12Lead preset={p} highlight={presetHighlight(p)} hideNote />
    </section>
  );
}

function UnknownPreset({ id }: { id: string }) {
  const random = PRESETS.length ? PRESETS[Math.floor(Math.random() * PRESETS.length)] : null;
  return (
    <main id="main" tabIndex={-1} className={`${s.page} ${s.unknown}`}>
      <p className={s.unknownEyebrow}>Атлас</p>
      <h1 className={s.unknownTitle}>Такой ЭКГ здесь нет.</h1>
      <p className={s.unknownText}>
        В атласе не нашлось записи «{id}». Возможно, ссылка устарела — откройте список или посмотрите случайную ЭКГ.
      </p>
      <div className={s.detailActions}>
        <Button to="/atlas" icon={<ArrowLeft />}>
          Весь атлас
        </Button>
        {random && (
          <Button variant="secondary" to={`/atlas/${random.id}`} icon={<Shuffle />}>
            Случайная ЭКГ
          </Button>
        )}
      </div>
    </main>
  );
}
