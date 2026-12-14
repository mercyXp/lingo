export type ReadingWordStatus = "correct" | "uncertain" | "missed" | "pending";

export type ReadingWord = {
  word: string;
  start: number;
  end: number;
};

export function tokenizeReadingWords(text: string): ReadingWord[] {
  return Array.from(text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu), (match) => ({
    word: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function normalizeWord(word: string) {
  return word.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/['’]/gu, "");
}

export function alignReadingWords(
  passage: string,
  finalTranscript: string,
  interimTranscript = "",
  isComplete = false,
): ReadingWordStatus[] {
  const passageWords = tokenizeReadingWords(passage);
  const statuses: ReadingWordStatus[] = passageWords.map(() => "pending");
  const spokenWords = tokenizeReadingWords(finalTranscript);
  let nextExpected = 0;

  for (const spokenWord of spokenWords) {
    if (nextExpected >= passageWords.length) break;

    const spoken = normalizeWord(spokenWord.word);
    let matchedIndex = -1;
    const searchEnd = Math.min(nextExpected + 5, passageWords.length);
    for (let index = nextExpected; index < searchEnd; index += 1) {
      if (normalizeWord(passageWords[index].word) === spoken) {
        matchedIndex = index;
        break;
      }
    }

    if (matchedIndex >= 0) {
      for (let index = nextExpected; index < matchedIndex; index += 1) {
        statuses[index] = isComplete ? "missed" : "uncertain";
      }
      statuses[matchedIndex] = "correct";
      nextExpected = matchedIndex + 1;
    } else {
      statuses[nextExpected] = "uncertain";
      nextExpected += 1;
    }
  }

  for (const [index] of tokenizeReadingWords(interimTranscript).entries()) {
    const expectedIndex = nextExpected + index;
    if (expectedIndex >= statuses.length) break;
    if (statuses[expectedIndex] === "pending") statuses[expectedIndex] = "uncertain";
  }

  if (isComplete) {
    for (let index = 0; index < statuses.length; index += 1) {
      if (statuses[index] === "pending") statuses[index] = "missed";
    }
  }

  return statuses;
}

export function splitReadingSentences(text: string): string[] {
  return text.match(/[^.!?。！？]+[.!?。！？]*/gu)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
}