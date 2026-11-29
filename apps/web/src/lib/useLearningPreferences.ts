import { useEffect, useState } from 'react';
import type { LearningPreferences } from '@app/shared';
import { getJson, patchJson } from './collections';

const path = '/api/program/learning-preferences';

export function saveLearningPreferences(preferences: Partial<LearningPreferences>) {
  return patchJson<LearningPreferences>(path, preferences);
}

export function useLearningPreferences(userId: string | undefined) {
  const [data, setData] = useState<{ userId: string; preferences: LearningPreferences }>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    setFailed(false);
    void getJson<LearningPreferences>(path).then(
      (preferences) => { if (active) setData({ userId, preferences }); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [userId, retry]);
  return {
    preferences: data?.userId === userId ? data?.preferences : undefined,
    failed,
    retry: () => setRetry((value) => value + 1),
  };
}
