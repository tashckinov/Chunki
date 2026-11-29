import { useState } from 'react';
import { BILINGUAL_TOPIC_INSTRUCTION, CHATMD_TABLE_INSTRUCTION, topicStudyInstructions, topicStudyImportSchema, topicStudyPatchSchema,
  type CurriculumTopic, type ExplanationLanguage, type TopicStudyContent } from '@app/shared';
import { TopicStudyMaterial } from '../../components/chatmd/TopicStudyMaterial';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { saveAdminTopicStudy, setAdminTopicVerification, type AdminCatalogTopic } from '../../lib/admin';

const field = 'w-full rounded-xl border border-border bg-surface px-3 py-2 text-text';
const emptyTheory = { explanation: '', keyPoints: [] };
const emptyStudy: TopicStudyContent = { ...emptyTheory, contrastExamples: [], exampleChunks: [] };
const languages = [{ value: 'ru', label: 'RU' }, { value: 'en', label: 'EN' }] as const;

export function TopicStudyEditor({ topic, curriculum, onChanged }: {
  topic: AdminCatalogTopic;
  curriculum?: CurriculumTopic;
  onChanged: () => void;
}) {
  const [draft, setDraft] = useState(topic.study ?? emptyStudy);
  const [saved, setSaved] = useState(topic.study ?? emptyStudy);
  const [verified, setVerified] = useState({ ru: topic.verified, en: !!topic.verifiedEn });
  const [language, setLanguage] = useState<ExplanationLanguage>('ru');
  const [compare, setCompare] = useState(false);
  const [json, setJson] = useState('');
  const [message, setMessage] = useState('');
  const [manualPrompt, setManualPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(false);
  const theory = language === 'ru' ? draft : draft.en ?? emptyTheory;
  const current = language === 'ru' ? saved : saved.en;
  const savedVersion = language === 'ru' ? (({ en: _, ...ru }) => ru)(saved) : saved.en;
  const draftVersion = language === 'ru' ? (({ en: _, ...ru }) => ru)(draft) : draft.en;
  const dirty = JSON.stringify(savedVersion) !== JSON.stringify(draftVersion);

  async function copyPrompt(mode: 'both' | ExplanationLanguage) {
    const output = mode === 'both' ? { ...emptyStudy, en: emptyTheory } : mode === 'en' ? { en: emptyTheory } : emptyStudy;
    const instruction = mode === 'both' ? BILINGUAL_TOPIC_INSTRUCTION :
      mode === 'en' ? 'Create only the English version. Match the objective, level, structure and English examples of the Russian version when supplied. Use only English in explanations and feedback.' :
      'Create only the Russian version, with English examples. Match the supplied English theory when available.';
    const reference = mode === 'en' && draft.explanation ? { explanation: draft.explanation, keyPoints: draft.keyPoints } :
      mode === 'ru' ? draft.en : undefined;
    const prompt = [CHATMD_TABLE_INSTRUCTION, topicStudyInstructions(topic, curriculum, mode === 'en' ? 'en' : 'ru'),
      instruction, reference ? 'Existing theory for reference: ' + JSON.stringify(reference) : '',
      'Return only valid JSON in this shape:', JSON.stringify(output, null, 2)].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(prompt);
      setManualPrompt('');
      setMessage('Промпт скопирован.');
    } catch {
      setManualPrompt(prompt);
    }
  }

  function importStudy() {
    try {
      const value = JSON.parse(json.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i, '$1'));
      const result = topicStudyImportSchema.safeParse(value);
      if (!result.success) {
        setMessage('Проверьте JSON и обязательные поля объяснения.');
        return;
      }
      setDraft((previous) => ({ ...previous, ...result.data }));
      setImported(true);
      setMessage('JSON загружен в редактор. Проверьте предпросмотр и сохраните нужные версии.');
    } catch {
      setMessage('Не удалось прочитать JSON.');
    }
  }

  async function save(both = false) {
    if (busy) return;
    const { en, ...ru } = draft;
    ru.keyPoints = ru.keyPoints.filter((point) => point.trim());
    const english = en && { ...en, keyPoints: en.keyPoints.filter((point) => point.trim()) };
    const payload = both ? { ...ru, en: english } : language === 'en' ? { en: english } :
      imported ? ru : { explanation: ru.explanation, keyPoints: ru.keyPoints };
    const result = topicStudyPatchSchema.safeParse(payload);
    if (!result.success) { setMessage('Добавьте объяснение и проверьте поля урока.'); return; }
    setBusy(true);
    try {
      const updated = await saveAdminTopicStudy(topic.key, result.data);
      const sharedChanged = JSON.stringify([saved.contrastExamples, saved.exampleChunks]) !==
        JSON.stringify([updated.contrastExamples, updated.exampleChunks]);
      setVerified({
        ru: verified.ru && !sharedChanged && saved.explanation === updated.explanation &&
          JSON.stringify(saved.keyPoints) === JSON.stringify(updated.keyPoints),
        en: verified.en && !sharedChanged && JSON.stringify(saved.en) === JSON.stringify(updated.en),
      });
      setSaved(updated);
      setDraft(both ? updated : language === 'ru' ? { ...updated, en: draft.en } :
        { ...draft, en: updated.en });
      if (both) setImported(false);
      onChanged();
      setMessage('Урок сохранён.');
    } catch {
      setMessage('Не удалось сохранить урок.');
    } finally { setBusy(false); }
  }

  async function verify() {
    setBusy(true);
    try {
      const { verified: active } = await setAdminTopicVerification(topic.key, !verified[language], saved, language);
      setVerified((previous) => ({ ...previous, [language]: active }));
      onChanged();
      setMessage(active ? 'Версия проверена.' : 'Отметка снята.');
    } catch {
      setMessage('Не удалось изменить отметку. Обновите урок, если его уже изменили.');
    } finally { setBusy(false); }
  }

  function preview(lang: ExplanationLanguage) {
    const variant = lang === 'ru' ? draft : draft.en;
    return <section key={lang} className="min-w-0 rounded-lg border border-border p-3">
      <h3 className="mb-2 text-sm font-semibold">Предпросмотр {lang.toUpperCase()}</h3>
      {variant?.explanation.trim() ? <TopicStudyMaterial key={lang} study={{ ...draft, ...variant }}
        language={lang} /> : <p className="text-meta">Версия отсутствует.</p>}
    </section>;
  }

  return <section className="space-y-4 rounded-xl border border-border p-4">
    <h2 className="text-section-title">Редактирование урока</h2>
    <fieldset disabled={busy} className="space-y-3">
      <SegmentedControl options={[...languages]} value={language} onChange={setLanguage} />
      <label className="grid gap-1 text-meta">Объяснение (ChatMD)
        <textarea rows={9} maxLength={16000} className={field} value={theory.explanation} onChange={(event) => {
          const next = { explanation: event.target.value, keyPoints: theory.keyPoints };
          setDraft(language === 'ru' ? { ...draft, ...next } : { ...draft, en: next });
        }} />
      </label>
      <label className="grid gap-1 text-meta">Ключевые пункты, по одному на строку
        <textarea rows={3} className={field} value={theory.keyPoints.join('\n')} onChange={(event) => {
          const next = { explanation: theory.explanation, keyPoints: event.target.value.split('\n') };
          setDraft(language === 'ru' ? { ...draft, ...next } : { ...draft, en: next });
        }} />
      </label>
      <details className="space-y-2 rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Промпт и импорт JSON</summary>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void copyPrompt('both')}>Промпт для RU и EN</Button>
          <Button size="sm" variant="secondary" onClick={() => void copyPrompt(language)}>Промпт для {language.toUpperCase()}</Button>
        </div>
        {manualPrompt && <textarea aria-label="Промпт для копирования" readOnly rows={5} className={field} value={manualPrompt} />}
        <textarea aria-label="JSON урока" rows={6} className={field + ' font-mono'} value={json}
          onChange={(event) => setJson(event.target.value)} />
        <Button size="sm" variant="secondary" disabled={!json.trim()} onClick={importStudy}>Импортировать в черновик</Button>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!theory.explanation.trim() || !dirty} onClick={() => void save()}>Сохранить {language.toUpperCase()}</Button>
        {imported && draft.explanation.trim() && draft.en?.explanation.trim() &&
          <Button size="sm" variant="secondary" onClick={() => void save(true)}>Сохранить обе версии</Button>}
        <Button size="sm" variant="secondary" disabled={!current?.explanation || dirty} onClick={() => void verify()}>
          {verified[language] ? 'Снять отметку' : 'Отметить проверенной'} · {language.toUpperCase()}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setCompare(!compare)}>{compare ? 'Один предпросмотр' : 'Сравнить версии'}</Button>
      </div>
    </fieldset>
    <div className={compare ? 'grid gap-3 lg:grid-cols-2' : ''}>{compare ? languages.map(({ value }) => preview(value)) : preview(language)}</div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
