import type { LanguageCode } from "@/lib/languages";

export type ResourceKind = "story" | "grammar";
export type ResourceLevel = "A1" | "A2" | "B1" | "B2";
export type ResourceTopic = "daily" | "travel" | "culture" | "work" | "grammar";

export type StoryParagraph = {
  targetText: string;
  translation: string;
};

export type ResourceVocabItem = {
  word: string;
  translation: string;
  note: string;
};

export type ResourceQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

export type GrammarRuleRow = {
  label: string;
  form: string;
  example: string;
  translation: string;
};

export type InbuiltStoryResource = {
  id: string;
  kind: "story";
  language: LanguageCode;
  level: ResourceLevel;
  topic: ResourceTopic;
  title: string;
  subtitle: string;
  readMinutes: number;
  featured?: boolean;
  coverTone: "blue" | "indigo" | "emerald" | "amber";
  paragraphs: StoryParagraph[];
  vocabulary: ResourceVocabItem[];
  quiz: ResourceQuizQuestion[];
};

export type InbuiltGrammarResource = {
  id: string;
  kind: "grammar";
  language: LanguageCode;
  level: ResourceLevel;
  topic: "grammar";
  title: string;
  subtitle: string;
  readMinutes: number;
  featured?: boolean;
  coverTone: "blue" | "indigo" | "emerald" | "amber";
  summary: string;
  rules: GrammarRuleRow[];
  tip: string;
  quiz: ResourceQuizQuestion[];
};

export type InbuiltResource = InbuiltStoryResource | InbuiltGrammarResource;

export const INBUILT_RESOURCES: InbuiltResource[] = [
  // ================= RUSSIAN =================
  {
    id: "ru-story-morning-cafe",
    kind: "story",
    language: "ru",
    level: "A1",
    topic: "daily",
    title: "Утренний кофе в маленьком кафе",
    subtitle: "A gentle A1 story about ordering coffee and chatting with a friendly barista.",
    readMinutes: 3,
    featured: true,
    coverTone: "blue",
    paragraphs: [
      {
        targetText: "Каждое утро Анна идёт в маленькое кафе на углу улицы. Там всегда тепло и пахнет свежей выпечкой.",
        translation: "Every morning Anna goes to a small cafe on the corner of the street. It is always warm there and smells of fresh pastries.",
      },
      {
        targetText: "Бариста Максим уже знает её любимый заказ: капучино с овсяным молоком и тёплый круассан.",
        translation: "The barista Maxim already knows her favorite order: a cappuccino with oat milk and a warm croissant.",
      },
      {
        targetText: "Пока она ждёт кофе, Анна открывает блокнот и записывает три новых русских слова, которые услышала вчера.",
        translation: "While she waits for her coffee, Anna opens her notebook and writes down three new Russian words she heard yesterday.",
      },
      {
        targetText: "«Доброе утро, Анна! Вот ваш кофе и хорошего дня!» — улыбается Максим. Она благодарит его и идёт на работу с отличным настроением.",
        translation: "\"Good morning, Anna! Here is your coffee and have a great day!\" Maxim smiles. She thanks him and heads to work in a great mood.",
      },
    ],
    vocabulary: [
      { word: "выпечка", translation: "pastries / baked goods", note: "Noun (feminine), uncountable" },
      { word: "заказ", translation: "order", note: "Noun (masculine)" },
      { word: "блокнот", translation: "notebook", note: "Noun (masculine)" },
      { word: "настроение", translation: "mood", note: "Noun (neuter)" },
    ],
    quiz: [
      {
        question: "What does Anna usually order at the cafe?",
        options: ["Green tea and cake", "Cappuccino with oat milk and a croissant", "Black coffee and toast"],
        correctIndex: 1,
      },
      {
        question: "What does Anna write in her notebook?",
        options: ["Her shopping list", "Three new Russian words", "Work emails"],
        correctIndex: 1,
      },
    ],
  },
  {
    id: "ru-story-train-kazan",
    kind: "story",
    language: "ru",
    level: "A2",
    topic: "travel",
    title: "Поезд в Казань",
    subtitle: "Overnight train conversations, tea in glass holders, and arriving in a new city.",
    readMinutes: 4,
    featured: true,
    coverTone: "indigo",
    paragraphs: [
      {
        targetText: "В пятницу вечером Алексей сел на ночной поезд из Москвы в Казань. За окном быстро мелькали огни вокзала и заснеженные деревья.",
        translation: "On Friday evening Alexey boarded the night train from Moscow to Kazan. Outside the window, station lights and snow-covered trees flashed past quickly.",
      },
      {
        targetText: "В купе с ним ехала пожилая пара, которая возвращалась домой после поездки к внукам. Через десять минут они уже пили горячий чай с лимоном из традиционных подстаканников.",
        translation: "In the compartment with him travelled an elderly couple returning home after visiting their grandchildren. Ten minutes later they were already drinking hot tea with lemon from traditional glass holders.",
      },
      {
        targetText: "Они долго разговаривали о путешествиях, кухне Татарстана и старых улицах города. Время пролетело незаметно.",
        translation: "They talked for a long time about travel, Tatarstan cuisine, and the old streets of the city. Time flew by unnoticed.",
      },
      {
        targetText: "Утром поезд прибыл точно по расписанию. Алексей вышел на платформу, вдохнул морозный воздух и понял, что выходные будут особенными.",
        translation: "In the morning the train arrived right on schedule. Alexey stepped onto the platform, breathed in the crisp air, and knew the weekend would be special.",
      },
    ],
    vocabulary: [
      { word: "вокзал", translation: "train station", note: "Main railway terminal" },
      { word: "подстаканник", translation: "tea glass holder", note: "Classic Russian train icon" },
      { word: "расписание", translation: "schedule / timetable", note: "по расписанию = on schedule" },
      { word: "особенный", translation: "special", note: "Adjective" },
    ],
    quiz: [
      {
        question: "Who did Alexey share the train compartment with?",
        options: ["A group of students", "An elderly couple", "A tour guide"],
        correctIndex: 1,
      },
      {
        question: "When did the train arrive in Kazan?",
        options: ["Late in the afternoon", "Right on schedule in the morning", "At midnight"],
        correctIndex: 1,
      },
    ],
  },
  {
    id: "ru-story-hermitage-rain",
    kind: "story",
    language: "ru",
    level: "B1",
    topic: "culture",
    title: "Дождь над Невой и тихие залы",
    subtitle: "An intermediate cultural story set in Saint Petersburg during a sudden summer rain.",
    readMinutes: 5,
    coverTone: "emerald",
    paragraphs: [
      {
        targetText: "Когда в Петербурге неожиданно начинается дождь, прохожие не спешат жаловаться — они просто достают зонты или заходят в ближайший музей или книжную лавку.",
        translation: "When rain starts unexpectedly in Saint Petersburg, passersby do not rush to complain — they simply take out umbrellas or step into the nearest museum or bookshop.",
      },
      {
        targetText: "Дарья планировала прогуляться по набережной, но серые тучи быстро изменили её планы. Она укрылась в уютном зале, где выставляли пейзажи девятнадцатого века.",
        translation: "Daria had planned to walk along the embankment, but grey clouds quickly changed her plans. She took shelter in a quiet gallery exhibiting nineteenth-century landscapes.",
      },
      {
        targetText: "В тишине было слышно, как капли стучат по высоким окнам. Рядом молодой художник делал быстрые наброски карандашом, изучая свет и тени на старинных полотнах.",
        translation: "In the stillness you could hear raindrops tapping against the tall windows. Nearby, a young artist was making quick pencil sketches, studying light and shadow on the old canvases.",
      },
      {
        targetText: "Через час небо прояснилось, и город заблестел под солнцем. Дарья вышла на Дворцовую площадь с ощущением, что случайная перемена планов подарила ей лучший день недели.",
        translation: "An hour later the sky cleared and the city glistened in the sunlight. Daria stepped out onto Palace Square feeling that an unexpected change of plans had given her the best day of the week.",
      },
    ],
    vocabulary: [
      { word: "набережная", translation: "embankment / waterfront", note: "Adjectival noun (feminine)" },
      { word: "набросок", translation: "sketch / rough draft", note: "Noun (masculine)" },
      { word: "проясниться", translation: "to clear up (sky/weather)", note: "Perfective verb" },
      { word: "ощущение", translation: "sensation / feeling", note: "Noun (neuter)" },
    ],
    quiz: [
      {
        question: "Why did Daria enter the gallery?",
        options: ["To meet a friend", "To take shelter from unexpected rain", "To buy a sketchbook"],
        correctIndex: 1,
      },
      {
        question: "What was the young artist doing inside?",
        options: ["Making pencil sketches of light and shadow", "Giving a guided tour", "Restoring frames"],
        correctIndex: 0,
      },
    ],
  },
  {
    id: "ru-grammar-cases",
    kind: "grammar",
    language: "ru",
    level: "A2",
    topic: "grammar",
    title: "Russian 6 Cases at a Glance",
    subtitle: "Understand how Russian noun endings show who does what, where, and to whom.",
    readMinutes: 4,
    featured: true,
    coverTone: "blue",
    summary: "Instead of relying strictly on word order like English, Russian changes noun and adjective endings across six cases to signal each word's role in a sentence.",
    rules: [
      { label: "Nominative (кто? что?)", form: "Dictionary form", example: "Книга лежит на столе.", translation: "The book is on the table." },
      { label: "Genitive (кого? чего?)", form: "-а/-я (m/n), -ы/-и (f)", example: "У меня нет времени.", translation: "I have no time." },
      { label: "Dative (кому? чему?)", form: "-у/-ю (m/n), -е/-и (f)", example: "Я пишу другу письмо.", translation: "I am writing a letter to a friend." },
      { label: "Accusative (кого? что?)", form: "-у/-ю (f), animate m = Gen", example: "Она читает статью.", translation: "She is reading an article." },
      { label: "Instrumental (кем? чем?)", form: "-ом/-ем (m/n), -ой/-ей (f)", example: "Мы пьём чай с лимоном.", translation: "We drink tea with lemon." },
      { label: "Prepositional (о ком? где?)", form: "-е (most nouns), -и (-ия/-ие/-ь)", example: "Он живёт в Москве.", translation: "He lives in Moscow." },
    ],
    tip: "Learn each preposition together with its case! For example, «в / на» + Prepositional = location (где?), while «в / на» + Accusative = direction (куда?).",
    quiz: [
      {
        question: "Which case answers 'где?' (where) after «в» or «на»?",
        options: ["Accusative", "Prepositional", "Instrumental"],
        correctIndex: 1,
      },
      {
        question: "Which case expresses 'without' or possession ('у меня нет ...')?",
        options: ["Genitive", "Dative", "Nominative"],
        correctIndex: 0,
      },
    ],
  },
  {
    id: "ru-grammar-aspect",
    kind: "grammar",
    language: "ru",
    level: "B1",
    topic: "grammar",
    title: "Imperfective vs. Perfective Verbs",
    subtitle: "Master the crucial choice between ongoing process and completed result in Russian.",
    readMinutes: 4,
    coverTone: "indigo",
    summary: "Almost every Russian action has a verb pair: an imperfective verb for habits, processes, or duration, and a perfective verb for a single completed outcome.",
    rules: [
      { label: "Imperfective (process / habit)", form: "читать / писать / делать", example: "Я читал книгу два часа.", translation: "I read (was reading) the book for two hours." },
      { label: "Perfective (completed result)", form: "прочитать / написать / сделать", example: "Я прочитал всю книгу вчера.", translation: "I finished reading the whole book yesterday." },
      { label: "Future (ongoing vs. result)", form: "буду + inf. vs. perf. present form", example: "Завтра я позвоню тебе.", translation: "Tomorrow I will call you (once, completed)." },
    ],
    tip: "Time words are great clues: «каждый день», «долго», and «обычно» almost always pair with imperfective; «наконец», «сразу», and «вдруг» pair with perfective.",
    quiz: [
      {
        question: "Which verb fits: 'Every morning I read the news'?",
        options: ["читаю (imperfective)", "прочитаю (perfective)", "прочитал"],
        correctIndex: 0,
      },
      {
        question: "Can a perfective verb be used to describe what is happening right now?",
        options: ["Yes, always", "No — its present conjugation expresses future completion", "Only in questions"],
        correctIndex: 1,
      },
    ],
  },

  // ================= ENGLISH =================
  {
    id: "en-story-city-garden",
    kind: "story",
    language: "en",
    level: "A2",
    topic: "daily",
    title: "The Rooftop Garden Above the Subway",
    subtitle: "An everyday English story about community, patience, and turning concrete green.",
    readMinutes: 3,
    featured: true,
    coverTone: "emerald",
    paragraphs: [
      {
        targetText: "Above a busy subway entrance, three neighbors decided to transform an empty grey terrace into a shared vegetable garden.",
        translation: "Над шумным входом в метро трое соседей решили превратить пустую серую террасу в общий огород.",
      },
      {
        targetText: "At first, they only had four wooden crates, a bag of soil, and a handful of basil seeds. Every evening after work, they took turns watering the plants.",
        translation: "Сначала у них было только четыре деревянных ящика, мешок земли и горсть семян базилика. Каждый вечер после работы они по очереди поливали растения.",
      },
      {
        targetText: "By July, bright cherry tomatoes and mint were growing along the railing. Office workers downstairs began stopping by to trade recipes and smile at the unexpected greenery.",
        translation: "К июлю вдоль перил уже росли яркие помидоры черри и мята. Сотрудники офисов этажом ниже начали заходить, чтобы обмениваться рецептами и улыбаться неожиданной зелени.",
      },
    ],
    vocabulary: [
      { word: "transform", translation: "преобразить / изменить", note: "Verb: change completely in appearance" },
      { word: "take turns", translation: "делать по очереди", note: "Idiom / collocation" },
      { word: "unexpected", translation: "неожиданный", note: "Adjective" },
    ],
    quiz: [
      {
        question: "Where did the neighbors build the garden?",
        options: ["In a public park", "On an empty terrace above a subway entrance", "Behind a school"],
        correctIndex: 1,
      },
      {
        question: "What did office workers downstairs do by July?",
        options: ["Complained about the noise", "Stopped by to trade recipes", "Moved away"],
        correctIndex: 1,
      },
    ],
  },
  {
    id: "en-story-interview-prep",
    kind: "story",
    language: "en",
    level: "B1",
    topic: "work",
    title: "Five Minutes Before the Interview",
    subtitle: "Natural workplace English for calming nerves and speaking clearly under pressure.",
    readMinutes: 4,
    coverTone: "blue",
    paragraphs: [
      {
        targetText: "Maya checked her notes one last time outside the glass conference room. Her heart was racing, even though she had practised her introduction all week.",
        translation: "Майя в последний раз заглянула в свои заметки перед стеклянной переговорной. Сердце билось быстро, хотя она всю неделю репетировала приветствие.",
      },
      {
        targetText: "Instead of trying to memorize complicated phrases, she reminded herself to pause, breathe, and give concrete examples from her previous projects.",
        translation: "Вместо того чтобы пытаться заучить сложные фразы, она напомнила себе делать паузы, дышать и приводить конкретные примеры из прошлых проектов.",
      },
      {
        targetText: "When the hiring manager asked about a tough challenge, Maya spoke honestly about a missed deadline and how her team rebuilt their workflow so it never happened again.",
        translation: "Когда руководитель спросил о сложной задаче, Майя честно рассказала о сорванном сроке и о том, как её команда перестроила процесс, чтобы это больше не повторилось.",
      },
    ],
    vocabulary: [
      { word: "concrete example", translation: "конкретный пример", note: "Useful interview collocation" },
      { word: "deadline", translation: "крайний срок", note: "missed deadline / meet a deadline" },
      { word: "workflow", translation: "рабочий процесс", note: "Noun" },
    ],
    quiz: [
      {
        question: "What strategy did Maya choose instead of memorizing complex phrases?",
        options: ["Speaking as fast as possible", "Pausing and giving concrete project examples", "Reading directly from a script"],
        correctIndex: 1,
      },
      {
        question: "What topic did the hiring manager ask Maya about?",
        options: ["A tough challenge", "Her salary expectations", "Her favorite hobby"],
        correctIndex: 0,
      },
    ],
  },
  {
    id: "en-grammar-present-perfect",
    kind: "grammar",
    language: "en",
    level: "A2",
    topic: "grammar",
    title: "Present Perfect vs. Past Simple",
    subtitle: "Know when to connect an experience to the present vs. lock it in a finished past time.",
    readMinutes: 4,
    coverTone: "indigo",
    summary: "English uses the Past Simple when the exact past time is finished and stated (yesterday, in 2022), and the Present Perfect when the experience or result matters right now.",
    rules: [
      { label: "Past Simple (finished time)", form: "Verb + -ed / irregular past", example: "I visited London last year.", translation: "Я побывал(а) в Лондоне в прошлом году." },
      { label: "Present Perfect (life experience)", form: "have/has + past participle", example: "I have visited London three times.", translation: "Я бывал(а) в Лондоне три раза." },
      { label: "Present Perfect (unfinished time / since)", form: "have/has + past participle", example: "She has lived here since 2021.", translation: "Она живёт здесь с 2021 года." },
    ],
    tip: "Never pair Present Perfect with finished time words like «yesterday», «last week», or «in 2020».",
    quiz: [
      {
        question: "Which sentence is grammatically natural?",
        options: ["I have seen him yesterday.", "I saw him yesterday.", "I did seen him yesterday."],
        correctIndex: 1,
      },
      {
        question: "Which tense fits 'since 2022' for an ongoing situation?",
        options: ["Present Perfect", "Past Simple", "Future Simple"],
        correctIndex: 0,
      },
    ],
  },

  // ================= FRENCH =================
  {
    id: "fr-story-bakery-lyon",
    kind: "story",
    language: "fr",
    level: "A1",
    topic: "daily",
    title: "Un dimanche matin à Lyon",
    subtitle: "Polite French greetings, fresh baguettes, and a sunny walk by the river.",
    readMinutes: 3,
    coverTone: "amber",
    paragraphs: [
      {
        targetText: "Le dimanche matin, Camille se lève tôt pour aller à la boulangerie du quartier. Les rues sont calmes et le soleil éclaire les façades colorées.",
        translation: "On Sunday morning, Camille wakes up early to go to the neighborhood bakery. The streets are quiet and the sun lights up the colorful facades.",
      },
      {
        targetText: "« Bonjour Madame ! Je voudrais une baguette tradition et deux pains au chocolat, s'il vous plaît. » La boulangère sourit et lui souhaite un bon dimanche.",
        translation: "\"Hello Ma'am! I would like a traditional baguette and two pains au chocolat, please.\" The baker smiles and wishes her a lovely Sunday.",
      },
      {
        targetText: "Ensuite, Camille s'assoit sur un banc près du Rhône et lit quelques pages de son roman préféré.",
        translation: "Afterwards, Camille sits on a bench near the Rhône and reads a few pages of her favorite novel.",
      },
    ],
    vocabulary: [
      { word: "la boulangerie", translation: "bakery", note: "Feminine noun" },
      { word: "je voudrais", translation: "I would like", note: "Polite conditional request" },
      { word: "ensuite", translation: "afterwards / then", note: "Connector" },
    ],
    quiz: [
      {
        question: "What does Camille buy at the bakery?",
        options: ["A cake and coffee", "A baguette and two pains au chocolat", "Cheese and apples"],
        correctIndex: 1,
      },
      {
        question: "Where does she sit afterwards?",
        options: ["On a bench near the Rhône river", "Inside a train station", "At her office"],
        correctIndex: 0,
      },
    ],
  },
  {
    id: "fr-grammar-passe-compose",
    kind: "grammar",
    language: "fr",
    level: "A2",
    topic: "grammar",
    title: "Passé Composé vs. Imparfait",
    subtitle: "Tell stories in French by pairing background descriptions with completed events.",
    readMinutes: 4,
    coverTone: "blue",
    summary: "French separates past actions into two complementary tenses: Imparfait sets the scene (weather, habits, ongoing states), while Passé Composé moves the plot forward.",
    rules: [
      { label: "Imparfait (scene / habit)", form: "stem + -ais, -ais, -ait, -ions, -iez, -aient", example: "Il faisait froid et il pleuvait.", translation: "It was cold and it was raining." },
      { label: "Passé Composé (single event)", form: "avoir/être + past participle", example: "Soudain, mon ami est arrivé.", translation: "Suddenly, my friend arrived." },
    ],
    tip: "Think of Imparfait as the stage lighting and Passé Composé as the sudden action happening on that stage.",
    quiz: [
      {
        question: "Which tense describes weather or background mood in a story?",
        options: ["Imparfait", "Passé Composé", "Futur Simple"],
        correctIndex: 0,
      },
      {
        question: "Which auxiliary verb is used with movement verbs like 'arriver' or 'aller'?",
        options: ["avoir", "être", "faire"],
        correctIndex: 1,
      },
    ],
  },

  // ================= GERMAN =================
  {
    id: "de-story-bicycle-berlin",
    kind: "story",
    language: "de",
    level: "A2",
    topic: "travel",
    title: "Mit dem Fahrrad durch den Park",
    subtitle: "An A2 German story about cycling across town and discovering a weekend market.",
    readMinutes: 3,
    coverTone: "emerald",
    paragraphs: [
      {
        targetText: "Am Samstagmorgen leiht sich Jonas ein Fahrrad und fährt entlang des Kanals. Die Luft ist frisch und viele Menschen joggen oder gehen mit ihren Hunden spazieren.",
        translation: "On Saturday morning Jonas rents a bicycle and rides along the canal. The air is fresh and many people are jogging or walking their dogs.",
      },
      {
        targetText: "Plötzlich sieht er auf einem kleinen Platz bunte Zelte und hört akustische Gitarrenmusik. Es ist ein Wochenmarkt mit frischem Obst, Käse und warmem Brot.",
        translation: "Suddenly he sees colorful tents on a small square and hears acoustic guitar music. It is a weekly market with fresh fruit, cheese, and warm bread.",
      },
      {
        targetText: "Jonas kauft eine Tüte Äpfel und setzt sich in die Sonne. Manchmal sind die besten Entdeckungen ganz ohne Stadtplan möglich.",
        translation: "Jonas buys a bag of apples and sits in the sun. Sometimes the best discoveries happen completely without a city map.",
      },
    ],
    vocabulary: [
      { word: "das Fahrrad", translation: "bicycle", note: "Neuter noun" },
      { word: "der Wochenmarkt", translation: "weekly market", note: "Compound noun" },
      { word: "die Entdeckung", translation: "discovery", note: "Feminine noun" },
    ],
    quiz: [
      {
        question: "How does Jonas travel along the canal?",
        options: ["By tram", "By bicycle", "By boat"],
        correctIndex: 1,
      },
      {
        question: "What does he buy at the market?",
        options: ["A bag of apples", "A jacket", "A city map"],
        correctIndex: 0,
      },
    ],
  },
  {
    id: "de-grammar-v2-word-order",
    kind: "grammar",
    language: "de",
    level: "A1",
    topic: "grammar",
    title: "German V2 Word Order Rule",
    subtitle: "Why the conjugated verb always sits in the second position in main clauses.",
    readMinutes: 3,
    coverTone: "indigo",
    summary: "In German statements, the conjugated verb strictly stays in Position 2 — even when a time or place phrase moves to the front of the sentence.",
    rules: [
      { label: "Standard order", form: "Subject + Verb + Time + Object", example: "Ich lerne heute Deutsch.", translation: "I am learning German today." },
      { label: "Fronted time phrase", form: "Time + Verb + Subject + Object", example: "Heute lerne ich Deutsch.", translation: "Today I am learning German." },
    ],
    tip: "Notice that in «Heute lerne ich Deutsch», «lernen» stays in slot 2 and the subject «ich» moves right after the verb!",
    quiz: [
      {
        question: "Which sentence correctly follows the German V2 rule?",
        options: ["Morgen ich fahre nach Berlin.", "Morgen fahre ich nach Berlin.", "Fahre morgen ich nach Berlin."],
        correctIndex: 1,
      },
      {
        question: "What position does the conjugated verb occupy in a German main statement?",
        options: ["Position 1", "Position 2", "Always last"],
        correctIndex: 1,
      },
    ],
  },

  // ================= SPANISH =================
  {
    id: "es-story-bookshop-madrid",
    kind: "story",
    language: "es",
    level: "A2",
    topic: "culture",
    title: "La librería de las tardes lluviosas",
    subtitle: "A warm Spanish story about finding an unexpected handwritten note inside a used book.",
    readMinutes: 3,
    coverTone: "amber",
    paragraphs: [
      {
        targetText: "Cada vez que llueve en Madrid, Lucía entra en una pequeña librería de segunda mano cerca de la plaza. Las estanterías llegan hasta el techo y huele a papel antiguo.",
        translation: "Whenever it rains in Madrid, Lucía steps into a small secondhand bookshop near the square. The shelves reach the ceiling and it smells of old paper.",
      },
      {
        targetText: "Mientras hojea una colección de cuentos breves, encuentra una tarjeta postal doblada entre las páginas. En ella alguien escribió: «Disfruta de este viaje entre palabras».",
        translation: "While flipping through a collection of short stories, she finds a postcard folded between the pages. On it someone wrote: \"Enjoy this journey among words.\"",
      },
      {
        targetText: "Lucía compra el libro con una sonrisa y guarda la tarjeta como recuerdo para su propio escritorio.",
        translation: "Lucía buys the book with a smile and keeps the postcard as a keepsake for her own desk.",
      },
    ],
    vocabulary: [
      { word: "la librería", translation: "bookshop", note: "Note: 'biblioteca' = library" },
      { word: "hojear", translation: "to flip through pages", note: "Verb" },
      { word: "el recuerdo", translation: "keepsake / memory", note: "Masculine noun" },
    ],
    quiz: [
      {
        question: "What does Lucía find inside the book?",
        options: ["A folded postcard with a message", "A train ticket", "A pressed flower"],
        correctIndex: 0,
      },
      {
        question: "What does 'librería' mean in Spanish?",
        options: ["Public library", "Bookshop", "Notebook"],
        correctIndex: 1,
      },
    ],
  },
  {
    id: "es-grammar-ser-estar",
    kind: "grammar",
    language: "es",
    level: "A1",
    topic: "grammar",
    title: "Ser vs. Estar Made Clear",
    subtitle: "Understand the difference between essential identity (ser) and state or location (estar).",
    readMinutes: 3,
    coverTone: "blue",
    summary: "Spanish has two verbs for 'to be'. Use SER for identity, origin, time, and permanent traits; use ESTAR for location, feelings, and temporary states.",
    rules: [
      { label: "SER (identity / origin / time)", form: "soy, eres, es, somos, son", example: "Soy estudiante y es de Madrid.", translation: "I am a student and she/he is from Madrid." },
      { label: "ESTAR (location / feeling)", form: "estoy, estás, está, estamos, están", example: "Estoy feliz y el museo está cerca.", translation: "I am happy and the museum is nearby." },
    ],
    tip: "Memory hook: 'For how you feel and where you are, always use the verb ESTAR!'",
    quiz: [
      {
        question: "Which verb belongs in: 'El café ___ en la esquina' (location)?",
        options: ["es", "está", "son"],
        correctIndex: 1,
      },
      {
        question: "Which verb expresses nationality or profession?",
        options: ["ser", "estar", "tener"],
        correctIndex: 0,
      },
    ],
  },
];
