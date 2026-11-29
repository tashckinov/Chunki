import { useEffect, useState } from 'react';
import type { CurriculumTopic, ExplanationLanguage } from '@app/shared';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { fetchAdminCatalogTopic, type AdminCatalogTopic } from '../../lib/admin';
import { TopicStudyEditor } from './TopicStudyEditor';

export function QuickTopicReview({ keys, language, curriculum, onClose, onChanged }: {
  keys: string[];
  language: ExplanationLanguage;
  curriculum?: CurriculumTopic[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [topic, setTopic] = useState<AdminCatalogTopic>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const key = keys[index];

  useEffect(() => {
    let active = true;
    setFailed(false);
    void fetchAdminCatalogTopic(key).then(
      (value) => { if (active) setTopic(value); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [key, retry]);

  function navigate(next: number) {
    setTopic(undefined);
    setFailed(false);
    setIndex(next);
  }

  const current = topic?.key === key ? topic : undefined;
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}
    headline={current?.title ?? 'Предпросмотр урока'} className="max-w-[960px]"
    actions={<>
      <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>Закрыть</Button>
      {keys.length > 1 && <>
        <Button size="sm" variant="secondary" disabled={busy || index === 0} onClick={() => navigate(index - 1)}>Назад</Button>
        <Button size="sm" disabled={busy} onClick={() => index === keys.length - 1 ? onClose() : navigate(index + 1)}>
          {index === keys.length - 1 ? 'Готово' : 'Далее'}
        </Button>
      </>}
    </>}>
    {keys.length > 1 && <p className="mb-2 text-meta">Тема {index + 1} из {keys.length}</p>}
    {failed && <div className="space-y-2">
      <p role="alert" className="text-negative">Не удалось открыть урок.</p>
      <Button size="sm" variant="secondary" onClick={() => setRetry((value) => value + 1)}>Повторить</Button>
    </div>}
    {!current && !failed && <p role="status" className="text-meta">Загружаем урок…</p>}
    {current && <TopicStudyEditor key={key} topic={current} curriculum={curriculum?.find(({ id }) => id === current.curriculumId)}
      initialLanguage={language} quick onChanged={onChanged} onBusyChange={setBusy} />}
  </Dialog>;
}
