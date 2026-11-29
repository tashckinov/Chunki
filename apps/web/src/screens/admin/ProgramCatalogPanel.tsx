import { DataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Dialog } from '../../components/ui/Dialog';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { QuickTopicReview } from './QuickTopicReview';
import { buildTopicStudyPrompt, emptyStudy } from './topicStudyPrompt';
import { useEffect, useRef, useState } from 'react';
import { CEFR_LEVELS, TOPIC_CATEGORIES, type TopicIdentity, type CurriculumTopic, type ExplanationLanguage } from '@app/shared';
import { Button } from '../../components/ui/Button';
import { CurriculumEditor } from './CurriculumEditor';
import { TopicSuggestions } from './TopicSuggestions';
import { TopicStudyEditor } from './TopicStudyEditor';
import { ApiError } from '../../lib/collections';
import { fetchAdminCatalogTopic, fetchAdminTopicCatalog, fetchCurriculumTopics, saveAdminCatalogTopic, setTopicCurriculumLink, type AdminCatalogTopic } from '../../lib/admin';

const field = 'min-h-11 rounded-xl border border-border bg-surface px-3 text-text';

type CatalogRow = Awaited<ReturnType<typeof fetchAdminTopicCatalog>>['topics'][number];
const languages: { value: ExplanationLanguage; label: string }[] = [
  { value: 'ru', label: 'RU' }, { value: 'en', label: 'EN' },
];
function versionStatus(exists: boolean, verified: boolean) {
  return verified ? 'Проверено' : exists ? 'Черновик' : 'Отсутствует';
}

export function ProgramCatalogPanel() {
  const [curriculum, setCurriculum] = useState<CurriculumTopic[]>();
  const [curriculumError, setCurriculumError] = useState(false);
  const [link, setLink] = useState('');
  const [linkSaved, setLinkSaved] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionsOffset, setSuggestionsOffset] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState({ q: '' });
  const [data, setData] = useState<CatalogRow[]>();
  const [language, setLanguage] = useState<ExplanationLanguage>('ru');
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState<string[]>();
  const [copying, setCopying] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [manualPrompt, setManualPrompt] = useState<string>();
  const [listError, setListError] = useState(false);
  const [key, setKey] = useState<string>();
  const [topic, setTopic] = useState<AdminCatalogTopic>();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const detail = useRef<HTMLElement>(null);
  const curriculumSection = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetchCurriculumTopics().then((topics) => { if (active) setCurriculum(topics); })
      .catch(() => { if (active) setCurriculumError(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      const rows: CatalogRow[] = [];
      let offset: number | null = 0;
      while (active && offset !== null) {
        const result: Awaited<ReturnType<typeof fetchAdminTopicCatalog>> = await fetchAdminTopicCatalog(page.q, offset);
        rows.push(...result.topics);
        offset = result.nextOffset;
      }
      if (active) setData(rows);
    }
    void loadCatalog().catch(() => { if (active) setListError(true); });
    return () => { active = false; };
  }, [page]);

  useEffect(() => {
    if (!key) return;
    detail.current?.scrollIntoView({ block: 'start' });
    let active = true;
    fetchAdminCatalogTopic(key).then((value) => {
      if (!active) return;
      setTopic(value);
      setLink(value.curriculumId ?? '');
      setLinkSaved(false);
    })
      .catch(() => { if (active) setError('Не удалось открыть тему.'); });
    return () => { active = false; };
  }, [key]);

  function loadPage(q: string) {
    if (q !== page.q) { setData(undefined); setSelected([]); }
    setListError(false);
    setPage({ q });
  }

  function update(patch: Partial<TopicIdentity>) {
    setTopic((previous) => previous && { ...previous, ...patch });
    setSaved(false);
  }

  async function save() {
    if (!topic || !topic.title.trim() || saving) return;
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      setTopic({ ...await saveAdminCatalogTopic(topic), variants: topic.variants, ratings: topic.ratings });
      setSaved(true);
      loadPage(page.q);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409
        ? 'Такое название уже есть в каталоге. Найдите существующую тему через поиск.'
        : 'Не удалось сохранить тему.');
    } finally {
      setSaving(false);
    }
  }

  async function saveLink() {
    if (!topic || saving) return;
    setSaving(true);
    setError('');
    try {
      await setTopicCurriculumLink(topic.key, link || null);
      setTopic(await fetchAdminCatalogTopic(topic.key));
      setLinkSaved(true);
      loadPage(page.q);
    } catch {
      setError('Не удалось сохранить связь с учебной целью.');
    } finally {
      setSaving(false);
    }
  }

  function onCurriculumSaved(updated: CurriculumTopic) {
    setCurriculum((previous) => {
      const topics = previous ?? [];
      return topics.some(({ id }) => id === updated.id)
        ? topics.map((item) => item.id === updated.id ? updated : item)
        : [...topics, updated];
    });
    loadPage(page.q);
  }

  function openTopic(nextKey: string) {
    setTopic(undefined);
    setError('');
    setSaved(false);
    setKey(nextKey);
  }

  const linked = curriculum?.find((item) => item.id === topic?.curriculumId);
  const curriculumLoading = !!topic?.curriculumId && !curriculum && !curriculumError;
  if (key) return (
    <section ref={detail} className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="self-start" disabled={saving} onClick={() => {
        setKey(undefined); setTopic(undefined); setError(''); setSaved(false);
      }}>{showSuggestions ? 'К пожеланиям' : 'К каталогу'}</Button>
      {error && <p role="alert" className="text-negative">{error}</p>}
      {!topic && !error && <p className="text-body-secondary">Загрузка темы…</p>}
      {topic && (
        <>
          <header className="flex flex-col gap-3">
            <h2 className="text-section-title">
              {linked?.topic_number != null && '№' + linked.topic_number + ' · '}
              {topic.curriculumSlot && linked ? linked.title : topic.title}
            </h2>
            {topic.ratings && <p className="text-meta">Понятно: {topic.ratings.clear} · Непонятно: {topic.ratings.unclear}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => curriculumSection.current?.scrollIntoView({ block: 'start' })}>Настройки темы</Button>
            </div>
          </header>
          {topic.variants && topic.variants.length > 0 && (
            <details key={`variants:${topic.key}`} className="rounded-xl border border-border px-4 py-3">
              <summary className="cursor-pointer font-medium">Другие материалы этой темы</summary>
              <ul className="mt-2 divide-y divide-border">
                {topic.variants.map((variant) => (
                  <li key={variant.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0 wrap-anywhere">
                      <div>{variant.title}</div>
                      <div className="text-meta">{variant.curriculumSlot ? 'Основной материал' : variant.key}</div>
                    </div>
                    <Button variant="ghost" size="sm" disabled={saving} onClick={() => openTopic(variant.key)}>Открыть</Button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {curriculumLoading ? <p role="status" className="text-body-secondary">Загружаем учебную цель…</p> : (
            <TopicStudyEditor key={`editor:${topic.key}`} topic={topic} curriculum={linked}
              initialLanguage={language} onChanged={() => loadPage(page.q)} />
          )}
          <div ref={curriculumSection} className="flex scroll-mt-4 flex-col gap-4">
            {!topic.curriculumSlot && <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="flex flex-col gap-3 rounded-xl border border-border p-4">
              <fieldset disabled={saving} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1 text-meta">Название темы
                  <input value={topic.title} onChange={(event) => update({ title: event.target.value })}
                    className={field} maxLength={160} required />
                </label>
                <label className="flex flex-col gap-1 text-meta">Уровень CEFR
                  <select className={field} value={topic.level ?? ''} onChange={(event) =>
                    update({ level: CEFR_LEVELS.find((level) => level === event.target.value) ?? null })}>
                    <option value="">Уровень не указан</option>
                    {CEFR_LEVELS.map((level) => <option key={level}>{level}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-meta">Категория
                  <select className={field} value={topic.category} onChange={(event) => {
                    const category = TOPIC_CATEGORIES.find((item) => item === event.target.value);
                    if (category) update({ category });
                  }}>
                    {TOPIC_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
              </fieldset>
              <p className="text-meta wrap-anywhere">{[topic.key, ...topic.aliases].join(' · ')}</p>
              <Button type="submit" size="sm" className="self-start" disabled={saving || !topic.title.trim()}>Сохранить тему</Button>
              {saved && <p role="status" className="text-positive">Тема сохранена.</p>}
            </form>}
            <section className="flex flex-col gap-3 rounded-xl border border-border p-4">
              <h2 className="text-section-title">Учебная цель</h2>
              {topic.curriculumSlot && linked && <CurriculumEditor key={linked.id} topic={linked} onSaved={onCurriculumSaved} />}
              {!topic.curriculumSlot && linked && <p className="text-body-secondary">{linked.topic_number != null && `№${linked.topic_number} · `}{linked.level} · {linked.title} — {linked.objective}</p>}
              {curriculumError && <p className="text-negative">Не удалось загрузить учебные цели.</p>}
              {!topic.curriculumSlot && curriculum && (
                <>
                  <label className="flex flex-col gap-1 text-meta">Связать существующую тему
                    <select className={field} disabled={saving} value={link} onChange={(event) => { setLink(event.target.value); setLinkSaved(false); }}>
                      <option value="">Без связи с CEFR-каталогом</option>
                      {curriculum.map((item) => <option key={item.id} value={item.id}>{item.topic_number != null && `№${item.topic_number} · `}{item.level} · {item.title}</option>)}
                    </select>
                  </label>
                  <Button size="sm" variant="secondary" className="self-start" disabled={saving || link === (topic.curriculumId ?? '')}
                    onClick={() => void saveLink()}>Сохранить связь</Button>
                  {linkSaved && <p role="status" className="text-positive">Связь сохранена.</p>}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );

  if (showSuggestions) return (
    <section className="flex flex-col gap-3">
      <Button variant="ghost" size="sm" className="self-start" onClick={() => setShowSuggestions(false)}>К каталогу</Button>
      <TopicSuggestions onOpenTopic={openTopic} initialOffset={suggestionsOffset} onPageChange={setSuggestionsOffset} />
    </section>
  );

  async function copyPrompt(item: CatalogRow) {
    if (copying) return;
    setCopying(true);
    setCopyStatus('');
    const prompt = fetchAdminCatalogTopic(item.key).then((detail) => {
      const objective = curriculum?.find(({ id }) => id === detail.curriculumId);
      if (detail.curriculumId && !objective) throw new Error('Missing curriculum objective');
      return buildTopicStudyPrompt(detail, objective, detail.study ?? emptyStudy, language);
    });
    try {
      try {
        if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({
            'text/plain': prompt.then((text) => new Blob([text], { type: 'text/plain' })),
          })]);
        } else {
          await navigator.clipboard.writeText(await prompt);
        }
        setCopyStatus(`Промпт ${language.toUpperCase()} скопирован для «${item.title}».`);
      } catch {
        setManualPrompt(await prompt);
      }
    } catch {
      setCopyStatus('Не удалось загрузить данные для промпта.');
    } finally {
      setCopying(false);
    }
  }

  const columns: DataTableColumn<CatalogRow>[] = [
    { id: 'selection', label: 'Выбор', cell: (item) => <input type="checkbox" checked={selected.includes(item.key)}
      className="size-4 accent-accent" aria-label={`Выбрать тему «${item.title}»`}
      onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, item.key] : previous.filter((key) => key !== item.key))} /> },
    { id: 'number', label: '№ CEFR', sortValue: (item) => item.topicNumber ?? null, cell: (item) => item.topicNumber ?? '—' },
    { id: 'title', label: 'Тема', sortValue: (item) => item.title, cell: (item) =>
      <button type="button" className="min-w-40 text-left font-medium hover:text-accent" onClick={() => openTopic(item.key)}>{item.title}</button> },
    { id: 'level', label: 'Уровень', sortValue: (item) => item.level, cell: (item) => item.level ?? '—' },
    { id: 'ru', label: 'RU', sortValue: (item) => Number(item.hasRu) + Number(item.verified),
      cell: (item) => <span className={item.verified ? 'whitespace-nowrap text-positive' : 'whitespace-nowrap text-text-secondary'}>
        {versionStatus(item.hasRu, item.verified)}</span> },
    { id: 'en', label: 'EN', sortValue: (item) => Number(item.hasEn) + Number(item.verifiedEn),
      cell: (item) => <span className={item.verifiedEn ? 'whitespace-nowrap text-positive' : 'whitespace-nowrap text-text-secondary'}>
        {versionStatus(item.hasEn, item.verifiedEn)}</span> },
    { id: 'rating', label: 'Понятно / непонятно', sortValue: (item) => item.clear,
      cell: (item) => <span className="whitespace-nowrap tabular-nums">{item.clear ?? 0} / {item.unclear ?? 0}</span> },
    { id: 'actions', label: 'Действия', cell: (item) => <div className="flex gap-1 whitespace-nowrap">
      <Button size="sm" variant="ghost" disabled={copying || (!curriculum && !curriculumError)}
        onClick={() => void copyPrompt(item)}>Промпт {language.toUpperCase()}</Button>
      <Button size="sm" variant="secondary" onClick={() => setReview([item.key])}>Предпросмотр</Button>
    </div> },
  ];

  return (
    <section className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={() => setShowSuggestions(true)}>Все пожелания</Button>
      <details className="rounded-xl border border-border px-4 py-3">
        <summary className="cursor-pointer font-medium">Добавить учебную цель CEFR</summary>
        <CurriculumEditor onSaved={onCurriculumSaved} />
      </details>
      {curriculumError && <p className="text-negative">Не удалось загрузить учебные цели.</p>}
      <h2 className="text-section-title">Темы и материалы</h2>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); loadPage(search.trim()); }}>
        <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" aria-label="Поиск тем"
          placeholder="Номер, название или ключ" className={`${field} min-w-40 flex-1`} maxLength={160} />
        <Button type="submit" size="sm">Найти</Button>
      </form>
      {listError && <p role="alert" className="text-negative">Не удалось загрузить каталог.</p>}
      {!data && !listError && <p className="text-body-secondary">Загрузка…</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-36"><SegmentedControl options={languages} value={language} onChange={setLanguage} /></div>
        {selected.length > 0 && <div className="flex flex-wrap items-center gap-2">
          <span className="text-meta">Выбрано {selected.length}</span>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Снять выбор</Button>
          <Button size="sm" onClick={() => setReview([...selected])}>Проверить выбранные</Button>
        </div>}
      </div>
      {copyStatus && <p role="status" className="text-meta">{copyStatus}</p>}
      {data && <DataTable rows={data} columns={columns} rowKey={(item) => item.key}
        label="Темы и материалы" empty="Темы не найдены." />}
      {review && <QuickTopicReview keys={review} language={language} curriculum={curriculum}
        onClose={() => setReview(undefined)} onChanged={() => loadPage(page.q)} />}
      {manualPrompt && <Dialog open headline="Промпт для генерации" onOpenChange={(open) => { if (!open) setManualPrompt(undefined); }}
        actions={<Button size="sm" onClick={() => setManualPrompt(undefined)}>Закрыть</Button>}>
        <label className="grid gap-2 text-sm">Скопируйте промпт вручную
          <textarea readOnly rows={10} className={`${field} w-full py-2`} value={manualPrompt}
            onFocus={(event) => event.currentTarget.select()} />
        </label>
      </Dialog>}
    </section>
  );
}
