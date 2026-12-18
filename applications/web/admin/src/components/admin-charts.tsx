"use client";

import type { JSX, ReactNode } from "react";
import { BadgeTag, CircularIconContainer, type BadgeTone } from "@tongdontv/react-design-system";

export type ChartTone = "coral" | "info" | "success" | "warning" | "ash";

const TONE_HEX: Record<ChartTone, string> = {
  coral: "var(--theme-accent, #e11d48)",
  info: "#38bdf8",
  success: "#10b981",
  warning: "#f59e0b",
  ash: "#f4f4f6",
};

export interface SparklineSvgProps {
  points: readonly number[];
  tone?: ChartTone;
}

export function SparklineSvg({ points, tone = "success" }: SparklineSvgProps): JSX.Element {
  const safePoints = points.length >= 2 ? points : [0, ...points, points[0] ?? 1];
  const min = Math.min(...safePoints);
  const max = Math.max(...safePoints);
  const span = max - min || 1;
  const width = 120;
  const height = 34;

  const coords = safePoints.map((value, idx) => {
    const x = (idx / (safePoints.length - 1)) * width;
    const y = height - 4 - ((value - min) / span) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${coords.join(" L ")}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;
  const stroke = TONE_HEX[tone];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="admin-sparkline-svg"
      data-testid="kpi-sparkline"
      aria-hidden="true"
    >
      <path d={areaPath} fill={stroke} fillOpacity="0.14" />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface KpiStatCardProps {
  label: string;
  value: string | number;
  badgeText: string;
  badgeTone?: BadgeTone;
  chartTone?: ChartTone;
  sparkline?: readonly number[];
  icon: ReactNode;
  meta?: string | undefined;
}

export function KpiStatCard({
  label,
  value,
  badgeText,
  badgeTone = "neutral",
  chartTone = "success",
  sparkline = [2, 3, 4, 3, 5, 7],
  icon,
  meta,
}: KpiStatCardProps): JSX.Element {
  return (
    <article className="td-card admin-kpi-card">
      <div className="admin-kpi-head">
        <CircularIconContainer>{icon}</CircularIconContainer>
        <BadgeTag tone={badgeTone}>{badgeText}</BadgeTag>
      </div>
      <div className="admin-kpi-body">
        <span className="admin-kpi-label">{label}</span>
        <strong className="admin-kpi-value">{value}</strong>
        {meta ? <span className="admin-kpi-meta">{meta}</span> : null}
      </div>
      <SparklineSvg points={sparkline} tone={chartTone} />
    </article>
  );
}

export interface BreakdownSlice {
  label: string;
  value: number;
  tone: ChartTone;
}

export function BreakdownDonutChart({
  title,
  centerValue,
  centerLabel,
  slices,
}: {
  title: string;
  centerValue: string | number;
  centerLabel: string;
  slices: readonly BreakdownSlice[];
}): JSX.Element {
  const nonZero = slices.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="admin-breakdown-wrap">
      <div className="admin-donut-box">
        <svg viewBox="0 0 140 140" className="admin-donut-svg" role="img" aria-label={title}>
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#2c2c2c"
            strokeWidth="16"
          />
          {total > 0
            ? nonZero.map((slice) => {
                const segment = (slice.value / total) * circumference;
                const dashArray = `${segment.toFixed(2)} ${(circumference - segment).toFixed(2)}`;
                const dashOffset = (-cumulativeOffset).toFixed(2);
                cumulativeOffset += segment;
                return (
                  <circle
                    key={slice.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={TONE_HEX[slice.tone]}
                    strokeWidth="16"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 70 70)"
                  />
                );
              })
            : null}
        </svg>
        <div className="admin-donut-center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>

      <ul className="admin-legend-list">
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <li key={slice.label} className="admin-legend-item">
              <span className="admin-legend-left">
                <span
                  className="admin-legend-dot"
                  style={{ background: TONE_HEX[slice.tone] }}
                  aria-hidden="true"
                />
                <span>{slice.label}</span>
              </span>
              <span className="admin-legend-val">
                {slice.value} ({pct}%)
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface TrendPoint {
  label: string;
  value: number;
}

export function RevenueAreaChart({ points }: { points: readonly TrendPoint[] }): JSX.Element {
  const safe = points.length >= 2 ? points : [{ label: "Start", value: 0 }, ...(points.length === 1 ? points : [{ label: "Current", value: 0 }])];
  const max = Math.max(...safe.map((p) => p.value), 1);
  const width = 360;
  const height = 130;
  const padX = 12;
  const padY = 14;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = safe.map((point, idx) => {
    const x = padX + (idx / (safe.length - 1)) * usableW;
    const y = padY + usableH - (point.value / max) * usableH;
    return { x, y, label: point.label };
  });

  const linePath = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L ")}`;
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)},${height - padY} L ${coords[0]!.x.toFixed(1)},${height - padY} Z`;

  return (
    <div className="admin-chart-frame" data-testid="business-trend-chart">
      <svg viewBox={`0 0 ${width} ${height}`} className="admin-chart-svg" role="img" aria-label="Revenue trend chart">
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#17171d" strokeWidth="1" />
        <line x1={padX} y1={height / 2} x2={width - padX} y2={height / 2} stroke="#17171d" strokeWidth="1" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
        <path d={areaPath} fill="var(--theme-accent, #e11d48)" fillOpacity="0.18" />
        <path d={linePath} fill="none" stroke="var(--theme-accent, #e11d48)" strokeWidth="2.4" strokeLinecap="round" />
        {coords.map((c) => (
          <circle key={c.label} cx={c.x} cy={c.y} r="3.5" fill="#ffffff" stroke="var(--theme-accent, #e11d48)" strokeWidth="1.5" />
        ))}
      </svg>
      <div className="admin-chart-axis-labels">
        <span>{safe[0]?.label}</span>
        <span>{safe[safe.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function StreamingBarChart({
  bars,
}: {
  bars: readonly { label: string; value: number; tone: ChartTone }[];
}): JSX.Element {
  const max = Math.max(...bars.map((b) => b.value), 1);

  return (
    <div className="admin-bar-chart" data-testid="streaming-bar-chart">
      {bars.map((bar) => {
        const pct = Math.max(4, Math.round((bar.value / max) * 100));
        return (
          <div key={bar.label} className="admin-bar-row">
            <div className="admin-bar-meta">
              <span>{bar.label}</span>
              <span className="admin-bar-val">{bar.value}</span>
            </div>
            <div className="admin-bar-track">
              <div
                className="admin-bar-fill"
                style={{ width: `${pct}%`, background: TONE_HEX[bar.tone] }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
