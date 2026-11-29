import { BILINGUAL_TOPIC_INSTRUCTION, CHATMD_TABLE_INSTRUCTION, topicStudyInstructions,
  type CurriculumTopic, type ExplanationLanguage, type TopicIdentity, type TopicStudyContent } from '@app/shared';

export const emptyTheory = { explanation: '', keyPoints: [] };
export const emptyStudy: TopicStudyContent = { ...emptyTheory, contrastExamples: [], exampleChunks: [] };

export function buildTopicStudyPrompt(topic: TopicIdentity, curriculum: CurriculumTopic | undefined,
  study: TopicStudyContent, mode: 'both' | ExplanationLanguage) {
  const theoryExample = { explanation: 'ChatMD lesson', keyPoints: [] };
  const russianExample = { ...emptyStudy, explanation: 'Урок в формате ChatMD' };
  const output = mode === 'both' ? { ...russianExample, en: theoryExample } :
    mode === 'en' ? { en: theoryExample } : russianExample;
  const instruction = mode === 'both' ? BILINGUAL_TOPIC_INSTRUCTION :
    mode === 'en' ? 'Create only the English version. Match the objective, level, structure and English examples of the Russian version when supplied. Use only English in explanations and feedback.' :
    'Create only the Russian version, with English examples. Match the supplied English theory when available.';
  const reference = mode === 'en' && study.explanation ? { explanation: study.explanation, keyPoints: study.keyPoints } :
    mode === 'ru' ? study.en : undefined;
  return [
    CHATMD_TABLE_INSTRUCTION,
    topicStudyInstructions(topic, curriculum, mode === 'en' ? 'en' : 'ru'),
    instruction,
    reference ? 'Existing theory for reference: ' + JSON.stringify(reference) : '',
    'Return exactly one valid JSON object matching the shape below. Output raw JSON with double quotes and escaped newlines inside strings. Do not use a Markdown fence, add commentary, or return a standalone ChatMD lesson. Put the ChatMD lesson inside the explanation string.',
    JSON.stringify(output, null, 2),
  ].filter(Boolean).join('\n\n');
}
