import { useAppStore } from '../store/appStore';
import { LearningPreferencesForm } from '../components/ui/LearningPreferencesForm';

export function ScheduleScreen() {
  const { user, finishSchedule } = useAppStore();
  return <main className="scroll-clean mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-5 px-5 py-5">
    <h1 className="text-page-title">Настройка обучения</h1>
    {user && <LearningPreferencesForm key={user.id} userId={user.id} onFinish={() => void finishSchedule()} />}
  </main>;
}
