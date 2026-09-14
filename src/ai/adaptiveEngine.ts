import AsyncStorage from "@react-native-async-storage/async-storage";
import { ArmWeights, ContextVector, Reward, SuggestionId } from "../types";
import { SUGGESTION_IDS, contextToFeatureVector, FEATURE_NAMES } from "./suggestions";

const WEIGHTS_KEY = "@adaptive_engine/weights";
const COUNTS_KEY = "@adaptive_engine/counts";

const LEARNING_RATE = 0.08;
const EPSILON_MIN = 0.05;
const EPSILON_START = 0.35;
const EPSILON_DECAY = 0.985; // per interaction

function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * AdaptiveEngine is a contextual multi-armed bandit.
 * Each "arm" (suggestion) has its own linear weight vector over context
 * features. Predicted score = sigmoid(w . x). Weights update online via
 * stochastic gradient descent the instant the user gives feedback
 * (accept / snooze / dismiss). Everything is stored locally with
 * AsyncStorage — no network call is ever made by this module.
 */
export class AdaptiveEngine {
  private weights: ArmWeights = {};
  private counts: Record<string, number> = {};
  private totalInteractions = 0;
  private loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;
    const [wRaw, cRaw] = await Promise.all([
      AsyncStorage.getItem(WEIGHTS_KEY),
      AsyncStorage.getItem(COUNTS_KEY),
    ]);

    const numFeatures = FEATURE_NAMES.length;
    const freshWeights = () =>
      Object.fromEntries(
        SUGGESTION_IDS.map((id) => [
          id,
          Array.from({ length: numFeatures }, () => (Math.random() - 0.5) * 0.1),
        ])
      );

    if (wRaw) {
      const parsed = JSON.parse(wRaw);
      // Guard against a feature-vector schema change (e.g. a new context
      // signal was added): stale weight vectors of the wrong length would
      // silently misalign, so reinitialize instead of crashing or corrupting.
      const firstArm = SUGGESTION_IDS[0];
      const lengthMatches = parsed[firstArm]?.length === numFeatures;
      this.weights = lengthMatches ? parsed : freshWeights();
    } else {
      this.weights = freshWeights();
    }

    this.counts = cRaw
      ? JSON.parse(cRaw)
      : Object.fromEntries(SUGGESTION_IDS.map((id) => [id, 0]));

    this.totalInteractions = Object.values(this.counts).reduce((a, b) => a + b, 0);
    this.loaded = true;
  }

  private async persist(): Promise<void> {
    await Promise.all([
      AsyncStorage.setItem(WEIGHTS_KEY, JSON.stringify(this.weights)),
      AsyncStorage.setItem(COUNTS_KEY, JSON.stringify(this.counts)),
    ]);
  }

  getEpsilon(): number {
    const eps = EPSILON_START * Math.pow(EPSILON_DECAY, this.totalInteractions);
    return Math.max(EPSILON_MIN, eps);
  }

  getTotalInteractions(): number {
    return this.totalInteractions;
  }

  scoreAll(context: ContextVector): { id: SuggestionId; score: number }[] {
    const x = contextToFeatureVector(context);
    return SUGGESTION_IDS.map((id) => ({
      id,
      score: sigmoid(dot(this.weights[id], x)),
    })).sort((a, b) => b.score - a.score);
  }

  /**
   * Picks a suggestion using epsilon-greedy exploration:
   * - with probability epsilon, explore a random suggestion
   * - otherwise, exploit the highest-scoring one
   * Epsilon decays as the engine accumulates interactions, so the
   * companion explores a lot early on and settles as it learns.
   */
  choose(
    context: ContextVector,
    options?: { forceExploit?: boolean }
  ): { id: SuggestionId; score: number; explored: boolean } {
    const ranked = this.scoreAll(context);
    const epsilon = options?.forceExploit ? 0 : this.getEpsilon();
    const explore = Math.random() < epsilon;

    if (explore) {
      const idx = Math.floor(Math.random() * ranked.length);
      return { ...ranked[idx], explored: true };
    }
    return { ...ranked[0], explored: false };
  }

  /**
   * Online SGD update on a single (context, arm, reward) sample using
   * log-loss gradient for a sigmoid output: w += lr * (reward - pred) * x
   */
  async update(id: SuggestionId, context: ContextVector, reward: Reward): Promise<void> {
    await this.load();
    const x = contextToFeatureVector(context);
    const w = this.weights[id];
    const pred = sigmoid(dot(w, x));
    const error = reward - pred;

    for (let i = 0; i < w.length; i++) {
      w[i] += LEARNING_RATE * error * x[i];
    }

    this.counts[id] = (this.counts[id] ?? 0) + 1;
    this.totalInteractions += 1;
    await this.persist();
  }

  getWeightsSnapshot(): ArmWeights {
    return JSON.parse(JSON.stringify(this.weights));
  }

  getCounts(): Record<string, number> {
    return { ...this.counts };
  }

  async reset(): Promise<void> {
    await AsyncStorage.multiRemove([WEIGHTS_KEY, COUNTS_KEY]);
    this.loaded = false;
    this.weights = {};
    this.counts = {};
    this.totalInteractions = 0;
    await this.load();
  }
}

export const adaptiveEngine = new AdaptiveEngine();
