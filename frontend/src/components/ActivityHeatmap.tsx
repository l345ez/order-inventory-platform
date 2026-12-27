import React from "react";
import type { ActivityDay } from "../types";

interface ActivityHeatmapProps {
  days: ActivityDay[];
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ days }) => {
  return (
    <section className="gh-box heatmap-box">
      <div className="gh-box-header">
        <h2 className="gh-box-title">
          Order Fulfillment Activity
          <span className="label-outline mono">Last 14 days</span>
        </h2>
        <div className="heatmap-legend">
          <span>Less</span>
          <span className="legend-sq" style={{ background: "var(--contrib-0)" }} />
          <span className="legend-sq" style={{ background: "var(--contrib-1)" }} />
          <span className="legend-sq" style={{ background: "var(--contrib-2)" }} />
          <span className="legend-sq" style={{ background: "var(--contrib-3)" }} />
          <span className="legend-sq" style={{ background: "var(--contrib-4)" }} />
          <span>More</span>
        </div>
      </div>

      <div className="heatmap-inner">
        <div className="heatmap-cells">
          {days.map((day, index) => {
            const isToday = index === days.length - 1;
            return (
              <div key={day.date} className="heatmap-col">
                <div
                  className={`heatmap-square level-${day.level} ${isToday ? "is-today" : ""}`}
                  title={`${day.label}: ${day.orders} order(s) · $${day.revenue.toFixed(2)}`}
                />
                <span className="heatmap-day-label">
                  {index % 2 === 0 || isToday ? day.label.split(" ")[1] : ""}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: "12px", color: "var(--fg-muted)" }}>
          Hover any cell to inspect daily order volume and revenue settled in PostgreSQL.
        </div>
      </div>
    </section>
  );
};
