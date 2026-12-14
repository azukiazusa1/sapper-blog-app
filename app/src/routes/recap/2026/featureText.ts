import { m } from "$paraglide/messages";
import { features, type FeatureId } from "./Data2026";

export const featureNumber = (id: FeatureId) =>
  String(features.findIndex((feature) => feature.id === id) + 1).padStart(
    2,
    "0",
  );

export const featurePage = (id: FeatureId) =>
  features.find((feature) => feature.id === id)?.page ?? 0;

export const featureQuestion = (id: FeatureId) => {
  switch (id) {
    case "count":
      return m.recap2026CountQuestion();
    case "tags":
      return m.recap2026TagsQuestion();
    case "popular":
      return m.recap2026PopularQuestion();
    case "talks":
      return m.recap2026TalksQuestion();
    case "quiz":
      return m.recap2026QuizQuestion();
    case "monthly":
      return m.recap2026MonthlyQuestion();
  }
};
