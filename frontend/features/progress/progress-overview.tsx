"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock3, Layers, Mic, PenLine, RotateCw, Sparkles } from "lucide-react";
import { useAuth } from "@/app/auth-provider";
import { useLanguage } from "@/app/language-provider";
import { useLearningData } from "@/lib/use-learning-data";

export function ProgressOverview() {
  const { preferences, t } = useLanguage();
  const { user, syncStatus } = useAuth();
  const data = useLearningData();
  const reading = data.activities.filter((item) => item.kind === "reading");
  const writing = data.activities.filter((item) => item.kind === "writing");
  const speaking = data.activities.filter((item) => item.kind === "speaking");
  const wordsPracticed = reading.reduce((total, item) => total + item.words, 0);
  const savedWords = data.words.filter((word) => word.target === preferences.target);
  const wordsDue = savedWords.filter((word) => word.dueAt <= Date.now());
  const recent = [...data.activities].sort((a, b) => b.occurredAt - a.occurredAt).slice(0, 8);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);
    return {
      date,
      count: data.activities.filter((activity) => activity.occurredAt >= date.getTime() && activity.occurredAt < nextDate.getTime()).length,
    };
  });
  const chartMax = Math.max(1, ...lastSevenDays.map(({ count }) => count));
  const chartCoords = lastSevenDays.map(({ count }, index) => ({
    x: 20 + index * 110,
    y: 172 - (count / chartMax) * 132,
  }));
  const chartPoints = chartCoords.map(({ x, y }) => `${x},${y}`).join(" ");
  const chartAreaPoints = `20,172 ${chartPoints} 680,172`;
  const stats = [
    { label: t("progressWordsPracticed"), value: wordsPracticed, icon: BookOpen, tone: "blue" },
    { label: t("progressSavedWords"), value: savedWords.length, icon: Sparkles, tone: "amber" },
    { label: t("vocabularyDueLabel"), value: wordsDue.length, icon: RotateCw, tone: "violet" },
    { label: t("progressCompletedActivities"), value: data.activities.length, icon: Clock3, tone: "emerald" },
  ] as const;

  const scopeNotice = user && syncStatus === "synced" ? t("cloudSyncSynced") : t("progressLocalNotice");

  return (
    <div className="progress-overview">
      <div aria-label={scopeNotice} className="progress-stat-grid">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <section className={`progress-stat-card tone-${tone}`} key={label}>
            <span aria-hidden="true" className="progress-stat-icon"><Icon size={19} /></span>
            <div className="progress-stat-copy">
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          </section>
        ))}
      </div>

      <div className="progress-dashboard-grid">
        <div className="progress-main-column">
          <section aria-labelledby="progress-chart-heading" className="progress-chart-panel">
            <div className="section-heading">
              <div><h2 id="progress-chart-heading">{t("progressActivityTrend")}</h2><p>{t("progressLastSevenDays")}</p></div>
            </div>
            <figure aria-label={t("progressActivityTrend")} className="progress-chart">
              <svg aria-hidden="true" viewBox="0 0 700 200">
                <defs>
                  <linearGradient id="progressAreaGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {[40, 84, 128, 172].map((y) => <line className="progress-chart-gridline" key={y} x1="20" x2="680" y1={y} y2={y} />)}
                <polygon fill="url(#progressAreaGradient)" points={chartAreaPoints} />
                <polyline className="progress-chart-line" points={chartPoints} />
                {lastSevenDays.map(({ date, count }, index) => (
                  <circle className="progress-chart-point" cx={chartCoords[index].x} cy={chartCoords[index].y} key={date.toISOString()} r="5">
                    <title>{`${new Intl.DateTimeFormat(preferences.original, { dateStyle: "medium" }).format(date)}: ${count}`}</title>
                  </circle>
                ))}
              </svg>
              <figcaption className="progress-chart-labels">
                {lastSevenDays.map(({ date }) => <span key={date.toISOString()}>{new Intl.DateTimeFormat(preferences.original, { weekday: "short" }).format(date)}<br />{new Intl.DateTimeFormat(preferences.original, { month: "short", day: "numeric" }).format(date)}</span>)}
              </figcaption>
              {!data.activities.length ? <p className="progress-chart-empty">{t("progressNoChartData")}</p> : null}
            </figure>
          </section>

          <section aria-labelledby="progress-activity-heading" className="progress-activity-panel">
            <div className="section-heading">
              <div><h2 id="progress-activity-heading">{t("progressRecentActivity")}</h2><p>{scopeNotice}</p></div>
            </div>
            {recent.length ? (
              <ol className="progress-activity-list">
                {recent.map((activity) => {
                  const Icon = activity.kind === "reading" ? BookOpen : activity.kind === "writing" ? PenLine : Mic;
                  return (
                    <li key={activity.id}>
                      <span className="step-number" aria-hidden="true"><Icon size={15} /></span>
                      <strong>{t(activity.kind)}</strong>
                      {activity.words > 0 ? <span>{activity.kind === "reading" ? t("progressWordsPracticed") : t("writingWordsRecorded")}: {activity.words}</span> : null}
                      <time dateTime={new Date(activity.occurredAt).toISOString()}>{new Intl.DateTimeFormat(preferences.original, { dateStyle: "medium", timeStyle: "short" }).format(activity.occurredAt)}</time>
                    </li>
                  );
                })}
              </ol>
            ) : <p className="empty-copy progress-no-activity">{t("progressNoActivity")}</p>}
          </section>
        </div>

        <aside className="progress-side-column">
          <section aria-labelledby="progress-summary-heading" className="progress-summary-panel">
            <h2 id="progress-summary-heading">{t("progressSummaryTitle")}</h2>
            <ul className="progress-summary-list">
              <li><span>{t("progressCompletedReading")}</span><strong>{reading.length}</strong></li>
              <li><span>{t("progressCompletedWriting")}</span><strong>{writing.length}</strong></li>
              <li><span>{t("progressCompletedSpeaking")}</span><strong>{speaking.length}</strong></li>
              <li><span>{t("progressSavedWords")}</span><strong>{savedWords.length}</strong></li>
            </ul>
          </section>
          <section className="progress-encouragement">
            <div className="encouragement-badge"><CheckCircle2 aria-hidden="true" size={18} /></div>
            <h2>{t("progressEncouragementTitle")}</h2>
            <p>{t("progressEncouragementDetail")}</p>
            <Link className="primary-button" href="/reading">
              {t("continueLearning")} <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </section>
        </aside>
      </div>
      <p className="privacy-callout progress-scope-note">{user ? t("cloudAccountSignedInAs") + " " + (user.email ?? "") : t("progressScope")}</p>
    </div>
  );
}
