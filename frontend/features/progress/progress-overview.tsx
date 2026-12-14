"use client";

import { useLanguage } from "@/app/language-provider";
import { useLearningData } from "@/lib/use-learning-data";

export function ProgressOverview() {
  const { preferences, t } = useLanguage();
  const data = useLearningData();
  const reading = data.activities.filter((item) => item.kind === "reading");
  const writing = data.activities.filter((item) => item.kind === "writing");
  const speaking = data.activities.filter((item) => item.kind === "speaking");
  const wordsPracticed = reading.reduce((total, item) => total + item.words, 0);
  const recent = [...data.activities].sort((a, b) => b.occurredAt - a.occurredAt).slice(0, 8);
  const stats = [
    { label: t("progressCompletedReading"), value: reading.length },
    { label: t("progressCompletedWriting"), value: writing.length },
    { label: t("progressCompletedSpeaking"), value: speaking.length },
    { label: t("progressWordsPracticed"), value: wordsPracticed },
    { label: t("progressSavedWords"), value: data.words.length },
  ];

  return (
    <>
      <div aria-label={t("progressLocalNotice")} className="progress-stat-grid">
        {stats.map((stat) => (
          <section className="progress-stat-card" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
          </section>
        ))}
      </div>
      <section aria-labelledby="progress-activity-heading" className="module-panel progress-activity-panel">
        <div className="section-heading">
          <div>
            <h2 id="progress-activity-heading">{t("progressRecentActivity")}</h2>
            <p>{t("progressLocalNotice")}</p>
          </div>
        </div>
        {recent.length ? (
          <ol className="progress-activity-list">
            {recent.map((activity) => (
              <li key={activity.id}>
                <span className="step-number" aria-hidden="true">{activity.kind === "reading" ? "▤" : activity.kind === "writing" ? "✎" : "◖"}</span>
                <strong>{t(activity.kind)}</strong>
                {activity.kind === "reading" && activity.words > 0 ? <span>{t("progressWordsPracticed")}: {activity.words}</span> : null}
                <time dateTime={new Date(activity.occurredAt).toISOString()}>{new Intl.DateTimeFormat(preferences.original, { dateStyle: "medium", timeStyle: "short" }).format(activity.occurredAt)}</time>
              </li>
            ))}
          </ol>
        ) : <p className="empty-copy progress-no-activity">{t("progressNoActivity")}</p>}
      </section>
    </>
  );
}