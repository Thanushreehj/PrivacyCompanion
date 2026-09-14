export type SuggestionId =
  | "hydrate"
  | "stretch"
  | "focus_session"
  | "quick_break"
  | "journal_prompt"
  | "gratitude_note";

export interface Suggestion {
  id: SuggestionId;
  title: string;
  body: string;
}

export type Reward = 1 | 0.4 | 0; // accepted / snoozed / dismissed

export interface ContextVector {
  hourSin: number;
  hourCos: number;
  dayProgress: number; // 0-1 through the week
  isWeekend: number; // 0 or 1
  recentAcceptRate: number; // 0-1, rolling
  sinceLastOpenNorm: number; // 0-1, normalized minutes since last open
  checkFrequency: number; // 0-1, how compulsively the app has been opened in the last hour
}

export interface InteractionEvent {
  id?: number;
  timestamp: number;
  suggestionId: SuggestionId;
  reward: Reward;
  context: ContextVector;
}

export interface ArmWeights {
  [suggestionId: string]: number[]; // linear weight vector, one per context feature (+bias)
}
