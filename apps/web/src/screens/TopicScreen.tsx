import { useState } from 'react';
import { selectTopicStudy, type ExplanationLanguage } from '@app/shared';
import { useLearningPreferences } from '../lib/useLearningPreferences';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { track } from '../lib/productAnalytics';
import { useAppStore } from '../store/appStore';
import { daysUntil } from '../lib/schedule';
import { TopicStudyMaterial } from '../components/chatmd/TopicStudyMaterial';
import { TopicStudyRating } from './TopicStudyRating';
import { NavigationBar } from '../components/ui/NavigationBar';
import { Button } from '../components/ui/Button';

export function TopicScreen() {
  const s = useAppStore();
  const topic = s.programTopics.find((t) => t.id === s.activeTopicId);
  const study = s.activeTopicId ? s.topicStudyByTopic[s.activeTopicId] : undefined;

  const { preferences, failed: preferencesFailed } = useLearningPreferences(s.user?.id);
  const [override, setOverride] = useState<{ topicId: string; language: ExplanationLanguage }>();
  const language = override?.topicId === topic?.id ? override?.language ?? 'ru' : preferences?.language ?? 'ru';
  const selected = study ? selectTopicStudy(study, language) : undefined;

  if (!topic) {
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-[19px] font-medium">Тема не найдена</div>
        <Button size="sm" onClick={s.goProgram}>
          К программе
        </Button>
      </div>
    );
  }

  const waitingForReconfirm = topic.status === 'passed_once' && topic.nextReviewAt && new Date(topic.nextReviewAt).getTime() > Date.now();

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <NavigationBar title={topic.level ? `${topic.category} · ${topic.level}` : topic.category} onBack={s.back} />
      <div className="scroll-clean flex-1 min-h-0 px-5 pb-8 flex flex-col gap-7">
        <div>
          <div className="text-page-title">{s.user?.isAdmin && topic.topicNumber != null && `№${topic.topicNumber} · `}{topic.title}</div>
          <div className="text-meta mt-1.5">{topic.rationale}</div>
        </div>

        {!study && !s.topicStudyError && <div className="text-body-secondary py-8 text-center">Готовим материал…</div>}

        {!study && s.topicStudyError && (
          <div className="py-8 flex flex-col items-center gap-4 text-center">
            <div className="text-body-secondary">Не получилось загрузить материал.</div>
            <Button size="sm" onClick={() => void s.openTopic(topic.id, s.topicMode)}>
              Повторить
            </Button>
          </div>
        )}

        {study && !preferences && !preferencesFailed && !override && <p role="status" className="text-meta">Загружаем язык объяснений…</p>}
        {selected && (preferences || preferencesFailed || override) && <>
          <div className="max-w-44">
            <SegmentedControl options={[{ value: 'ru', label: 'RU' }, { value: 'en', label: 'EN' }]}
              value={language} onChange={(value) => setOverride({ topicId: topic.id, language: value })} />
          </div>
          {selected.language !== language && <p role="status" className="text-meta">
            {selected.language === 'ru' ? 'Английской версии пока нет. Показан урок на русском.' : 'Русской версии пока нет. Показан урок на английском.'}
          </p>}
          <div lang={selected.language} className="flex flex-col gap-5">
            <TopicStudyMaterial key={topic.id + ':' + selected.language} language={selected.language} study={selected.study} />
          </div>
        </>}
        {study && <TopicStudyRating key={topic.id + '-rating'} topicId={topic.id} />}

        {topic.status !== 'assigned' && (
          <div className="space-y-1 border-l-2 border-accent pl-4">
            <p className="text-sm font-semibold">Вы уже прошли эту тему</p>
            <p className="text-body-secondary">Освежите правило и попробуйте применить его в разговоре или письме.</p>
          </div>
        )}
        {waitingForReconfirm && topic.nextReviewAt && (
          <div className="text-body-secondary border-l-2 border-border pl-4">Контрольная проверка будет доступна через {daysUntil(topic.nextReviewAt)} дн.</div>
        )}
        {s.gradingError && <p role="alert" className="text-negative">{s.gradingError}</p>}
        {s.topicMode === 'study' && topic.status !== 'mastered' && !waitingForReconfirm && (
          <Button size="lg" onClick={() => {
            if (study && topic.status === 'assigned') {
              track(s.user?.id, 'topic_study_started', { contentId: topic.id,
                context: topic.source === 'self' ? 'independent' : 'recommended' });
            }
            void s.goExercises();
          }} className="w-full">
            К упражнениям
          </Button>
        )}
      </div>
    </div>
  );
}
