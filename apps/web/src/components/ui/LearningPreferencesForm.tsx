import { useAppStore } from '../../store/appStore';
import { useState } from 'react';
import type { ExplanationLanguage, LearningPreferences } from '@app/shared';
import { saveLearningPreferences, useLearningPreferences } from '../../lib/useLearningPreferences';
import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { WeekdayPicker } from './WeekdayPicker';

const languages: { value: ExplanationLanguage; label: string }[] = [
  { value: 'ru', label: 'Русский' }, { value: 'en', label: 'English' },
];

export function LearningPreferencesForm({ userId, onFinish }: { userId: string; onFinish?: () => void }) {
  const { preferences, failed, retry } = useLearningPreferences(userId);
  if (failed) return <div className="space-y-2">
    <p role="alert" className="text-negative">Не удалось загрузить настройки обучения.</p>
    <Button size="sm" variant="secondary" onClick={retry}>Повторить</Button>
    {onFinish && <Button size="sm" variant="ghost" onClick={onFinish}>Пропустить</Button>}
  </div>;
  if (!preferences) return <p role="status" className="text-meta">Загружаем настройки обучения…</p>;
  return <PreferencesFields initial={preferences} onFinish={onFinish} />;
}

function PreferencesFields({ initial, onFinish }: { initial: LearningPreferences; onFinish?: () => void }) {
  const [language, setLanguage] = useState(initial.language);
  const defaultDays = initial.days ?? (onFinish ? [] : [0, 1, 2, 3, 4, 5, 6]);
  const defaultFrequency = defaultDays.length || 3;
  const [days, setDays] = useState(defaultDays);
  const [frequency, setFrequency] = useState(defaultFrequency);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const staged = !!onFinish;
  const scheduleChanged = days.join() !== defaultDays.join() || frequency !== defaultFrequency;

  async function save() {
    if (busy || ((staged || scheduleChanged) && days.length !== frequency)) return;
    setBusy(true);
    setMessage('');
    try {
      const updated = await saveLearningPreferences({ language, ...(staged || scheduleChanged ? { days } : {}) });
      if (updated.days) useAppStore.getState().setStudyDays(updated.days);
      setMessage('Настройки сохранены.');
      onFinish?.();
    } catch {
      setMessage('Не удалось сохранить настройки.');
    } finally { setBusy(false); }
  }

  return <fieldset disabled={busy} className="space-y-4">
    {staged && <p className="text-meta">Шаг {step} из 3</p>}
    {(!staged || step === 1) && <div className="space-y-2">
      <h2 className="text-sm font-semibold">{staged ? 'На каком языке вам удобнее изучать материал?' : 'Язык объяснений'}</h2>
      <SegmentedControl options={languages} value={language} onChange={setLanguage} />
      <p className="text-meta">{language === 'ru' ? 'Объяснения на русском, примеры и практика на английском.' : 'Объяснения, примеры и практика на английском.'}</p>
    </div>}
    {(!staged || step === 2) && <label className="grid gap-2 text-sm font-medium">
      {staged ? 'Сколько раз в неделю вы хотите заниматься?' : 'Занятий в неделю'}
      <select className="rounded-lg border border-border bg-surface p-2 text-text" value={frequency} onChange={(event) => {
        const count = Number(event.target.value);
        setFrequency(count);
        setDays((previous) => previous.slice(0, count));
      }}>
        {Array.from({ length: 7 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
      </select>
    </label>}
    {(!staged || step === 3) && <div className="space-y-2">
      {staged && <h2 className="text-sm font-semibold">В какие дни вам удобно заниматься?</h2>}
      <WeekdayPicker days={days} onChange={setDays} limit={frequency} />
      <p className="text-meta">{days.length} из {frequency} выбрано. Напоминания настраиваются отдельно.</p>
    </div>}
    {message && <p role="status" className="text-meta">{message}</p>}
    <div className="flex flex-wrap gap-2">
      {staged && step > 1 && <Button variant="secondary" onClick={() => setStep(step - 1)}>Назад</Button>}
      {staged && step < 3 ? <Button onClick={() => setStep(step + 1)}>Далее</Button> :
        <Button disabled={(staged || scheduleChanged) && days.length !== frequency} onClick={() => void save()}>
          {busy ? 'Сохраняем…' : 'Сохранить настройки'}
        </Button>}
      {onFinish && <Button variant="ghost" onClick={onFinish}>Пропустить</Button>}
    </div>
  </fieldset>;
}
