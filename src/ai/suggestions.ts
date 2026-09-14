import { ContextVector, Suggestion, SuggestionId } from "../types";

export const SUGGESTIONS: Record<SuggestionId, Suggestion> = {
  hydrate: {
    id: "hydrate",
    title: "Hydration check",
    body: "It's been a while — grab a glass of water.",
  },
  stretch: {
    id: "stretch",
    title: "Quick stretch",
    body: "60 seconds to roll your shoulders and neck.",
  },
  focus_session: {
    id: "focus_session",
    title: "Focus session",
    body: "Start a 25-minute distraction-free block.",
  },
  quick_break: {
    id: "quick_break",
    title: "Micro-break",
    body: "Step away from the screen for 5 minutes.",
  },
  journal_prompt: {
    id: "journal_prompt",
    title: "Journal prompt",
    body: "What's one thing that went well today?",
  },
  gratitude_note: {
    id: "gratitude_note",
    title: "Gratitude note",
    body: "Name one small thing you're grateful for right now.",
  },
};

export const SUGGESTION_IDS = Object.keys(SUGGESTIONS) as SuggestionId[];

/**
 * Builds a normalized context vector purely from on-device signals.
 * Nothing here ever leaves the device.
 */
export function buildContext(params: {
  now: Date;
  recentAcceptRate: number;
  minutesSinceLastOpen: number;
  checkFrequency: number;
}): ContextVector {
  const { now, recentAcceptRate, minutesSinceLastOpen, checkFrequency } = params;
  const hour = now.getHours() + now.getMinutes() / 60;
  const angle = (hour / 24) * 2 * Math.PI;
  const day = now.getDay(); // 0-6
  const dayProgress = day / 6;
  const isWeekend = day === 0 || day === 6 ? 1 : 0;
  const sinceLastOpenNorm = Math.min(minutesSinceLastOpen / 240, 1); // cap at 4h

  return {
    hourSin: Math.sin(angle),
    hourCos: Math.cos(angle),
    dayProgress,
    isWeekend,
    recentAcceptRate,
    sinceLastOpenNorm,
    checkFrequency,
  };
}

export function contextToFeatureVector(ctx: ContextVector): number[] {
  // +1 bias term at the end
  return [
    ctx.hourSin,
    ctx.hourCos,
    ctx.dayProgress,
    ctx.isWeekend,
    ctx.recentAcceptRate,
    ctx.sinceLastOpenNorm,
    ctx.checkFrequency,
    1,
  ];
}

export const FEATURE_NAMES = [
  "hourSin",
  "hourCos",
  "dayProgress",
  "isWeekend",
  "recentAcceptRate",
  "sinceLastOpenNorm",
  "checkFrequency",
  "bias",
];
