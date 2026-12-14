"use client";

import { useEffect, useState } from "react";
import { getLearningData, LEARNING_DATA_EVENT, type LearningData } from "@/lib/learning-data";

export function useLearningData() {
  const [data, setData] = useState<LearningData>({ activities: [], words: [] });

  useEffect(() => {
    const refresh = () => setData(getLearningData());
    refresh();
    window.addEventListener(LEARNING_DATA_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LEARNING_DATA_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return data;
}