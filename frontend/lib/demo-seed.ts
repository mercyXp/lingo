import type { LearningData } from "@/lib/learning-data";
import type { SavedReadingMaterial } from "@/lib/supabase/sync";

export const DEMO_USER_PROFILE = {
  id: "lingo-judge-demo",
  email: "demo-judge@lingo.app",
  displayName: "Demo Judge",
} as const;

export function getDemoLearningData(now = Date.now()): LearningData {
  const day = 24 * 60 * 60 * 1000;
  return {
    activities: [
      { id: "demo-act-1", kind: "reading", occurredAt: now - 6 * day + 3600_000, words: 128 },
      { id: "demo-act-2", kind: "writing", occurredAt: now - 5 * day + 7200_000, words: 64 },
      { id: "demo-act-3", kind: "speaking", occurredAt: now - 4 * day + 5400_000, words: 0 },
      { id: "demo-act-4", kind: "reading", occurredAt: now - 3 * day + 3600_000, words: 142 },
      { id: "demo-act-5", kind: "writing", occurredAt: now - 2 * day + 9000_000, words: 86 },
      { id: "demo-act-6", kind: "reading", occurredAt: now - 1 * day + 4200_000, words: 115 },
      { id: "demo-act-7", kind: "speaking", occurredAt: now - 1800_000, words: 0 },
    ],
    words: [
      {
        id: "demo-word-1",
        word: "Привет",
        translation: "Hello / Hi",
        definition: "Friendly informal greeting in Russian",
        example: "Привет! Как проходит твой день?",
        target: "ru",
        original: "en",
        createdAt: now - 5 * day,
        dueAt: now - 3600_000,
        intervalDays: 1,
        reviewCount: 2,
      },
      {
        id: "demo-word-2",
        word: "Вдохновение",
        translation: "Inspiration",
        definition: "A feeling of enthusiasm that gives you creative ideas",
        example: "Чтение на новом языке приносит вдохновение.",
        target: "ru",
        original: "en",
        createdAt: now - 4 * day,
        dueAt: now - 1800_000,
        intervalDays: 0,
        reviewCount: 1,
      },
      {
        id: "demo-word-3",
        word: "Путешествие",
        translation: "Journey / Trip",
        definition: "An act of travelling from one place to another",
        example: "Наше путешествие началось ранним утром.",
        target: "ru",
        original: "en",
        createdAt: now - 3 * day,
        dueAt: now - 600_000,
        intervalDays: 1,
        reviewCount: 1,
      },
      {
        id: "demo-word-4",
        word: "Уверенность",
        translation: "Confidence",
        definition: "Trust in your own speaking and comprehension abilities",
        example: "Регулярная практика развивает уверенность в речи.",
        target: "ru",
        original: "en",
        createdAt: now - 2 * day,
        dueAt: now + 2 * day,
        intervalDays: 2,
        reviewCount: 3,
      },
      {
        id: "demo-word-5",
        word: "Спасибо",
        translation: "Thank you",
        definition: "Polite expression of gratitude",
        example: "Большое спасибо за помощь с произношением!",
        target: "ru",
        original: "en",
        createdAt: now - 6 * day,
        dueAt: now + 4 * day,
        intervalDays: 4,
        reviewCount: 4,
      },
      {
        id: "demo-word-6",
        word: "Fluency",
        translation: "Беглость речи",
        definition: "The ability to speak or write a language smoothly and accurately",
        example: "Daily reading aloud builds natural fluency.",
        target: "en",
        original: "ru",
        createdAt: now - 2 * day,
        dueAt: now - 1200_000,
        intervalDays: 0,
        reviewCount: 1,
      },
    ],
  };
}

export function getDemoReadingMaterials(): SavedReadingMaterial[] {
  const russianSample =
    "Утро в небольшом приморском городе начинается тихо и светло. Когда солнце поднимается над водой, на узких улицах открываются маленькие кофейни, и в воздухе появляется аромат свежего хлеба. Местные жители здороваются друг с другом, обсуждают новости и не спеша идут по своим делам. Изучать язык через живые истории гораздо интереснее, чем просто заучивать отдельные правила. Когда вы читаете короткий отрывок вслух, вы сразу тренируете ритм, интонацию и уверенность. Даже пять минут внимательного чтения каждый день помогают замечать новые слова, понимать естественные выражения и чувствовать себя свободнее в реальном общении.";

  const englishSample =
    "Learning a new language works best when reading, listening, and speaking support one another in everyday situations. Instead of memorizing isolated vocabulary lists, learners build lasting fluency by exploring short passages they genuinely enjoy. When you read a paragraph aloud, your ear begins to notice natural rhythm, stress patterns, and pronunciation details that silent reading often misses. Over time, familiar phrases turn into confident spoken expressions. Just a few focused minutes of reading aloud and reviewing key words each day can transform passive understanding into real-world communication skills you can use anywhere.";

  return [
    {
      id: "demo-material-ru",
      title: "Утро у моря — Russian Reading Sample",
      kind: "text",
      targetLanguage: "ru",
      storagePath: null,
      sourceUrl: null,
      excerpt: russianSample.slice(0, 180),
      pageCount: 1,
      pages: [{ number: 1, text: russianSample }],
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
    {
      id: "demo-material-en",
      title: "Everyday Fluency — English Reading Sample",
      kind: "text",
      targetLanguage: "en",
      storagePath: null,
      sourceUrl: null,
      excerpt: englishSample.slice(0, 180),
      pageCount: 1,
      pages: [{ number: 1, text: englishSample }],
      createdAt: new Date(Date.now() - 172_800_000).toISOString(),
    },
  ];
}
