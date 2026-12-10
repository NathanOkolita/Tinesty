let cachedDefinitions: Promise<Record<string, string>> | null = null;

export function hideAnswerInDefinition(definition: string, answer: string): string {
  const normalizedAnswer = answer.trim();
  if (!normalizedAnswer) return definition;

  const escapedAnswer = normalizedAnswer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hidden = definition
    .replace(new RegExp(escapedAnswer, "gi"), "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();

  return hidden || "Definition clue unavailable for this word.";
}

export function loadWordDefinitions(): Promise<Record<string, string>> {
  cachedDefinitions ??= fetch("/dictionary/definitions.json")
    .then((response) => {
      if (!response.ok) throw new Error("Unable to load word definitions");
      return response.json() as Promise<Record<string, string>>;
    })
    .catch(() => ({}));
  return cachedDefinitions;
}
