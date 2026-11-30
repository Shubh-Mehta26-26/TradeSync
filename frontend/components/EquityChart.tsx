"use client";

import React, { useMemo, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

interface DailyPnLPoint {
  id: string;
  trading_date: string;
  net_pnl: string;
  status: string;
}

interface EquityChartProps {
  dailyPnLs: DailyPnLPoint[];
}

export default function EquityChart({ dailyPnLs }: EquityChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showPending, setShowPending] = useState(true);

  const series = useMemo(() => {
    const filtered = dailyPnLs
      .filter((d) => (showPending ? true : d.status === "approved"))
      .slice()
      .sort((a, b) => a.trading_date.localeCompare(b.trading_date));

    let running = 0;
    return filtered.map((d) => {
      const daily = parseFloat(d.net_pnl) || 0;
      running += daily;
      return {
        id: d.id,
        date: d.trading_date,
        daily,
        cumulative: running,
        status: d.status,
      };
    });
  }, [dailyPnLs, showPending]);

  if (dailyPnLs.length === 0) {
    return (
      <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-[210px] animate-fade-in-up">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-3">
          <TrendingUp className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-slate-200">Cumulative P&L Curve</p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Log your first trading session using <span className="text-emerald-400 font-medium">+ Daily P&amp;L</span> to visualize your partnership equity trajectory.
        </p>
      </div>
    );
  }

  const width = 760;
  const height = 200;
  const padX = 28;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const values = series.map((s) => s.cumulative);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0, ...values);
  const range = maxVal - minVal || 100;

  const getX = (idx: number) => {
    if (series.length <= 1) return padX + innerW / 2;
    return padX + (idx / (series.length - 1)) * innerW;
  };

  const getY = (val: number) => {
    return padY + innerH - ((val - minVal) / range) * innerH;
  };

  const zeroY = getY(0);
  const latest = series[series.length - 1];
  const isOverallPositive = (latest?.cumulative ?? 0) >= 0;
  const strokeColor = isOverallPositive ? "#34d399" : "#fb7185";

  const linePath = series
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(pt.cumulative).toFixed(1)}`)
    .join(" ");

  const areaPath =
    series.length > 0
      ? `${linePath} L ${getX(series.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`
      : "";

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : latest;

  return (
    <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden animate-fade-in-up">
      {/* Subtle ambient glow */}
      <div
        className={`pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-15 ${
          isOverallPositive ? "bg-emerald-500" : "bg-rose-500"
        }`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 relative z-10">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              isOverallPositive
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400"
            }`}
          >
            {isOverallPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Cumulative P&amp;L Trajectory</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800/90 text-slate-300 border border-slate-700/70">
                {series.length} {series.length === 1 ? "session" : "sessions"}
              </span>
            </div>
            {activePoint && (
              <div className="flex items-center gap-3 text-xs mt-0.5">
                <span className="text-slate-400 font-mono-num">{activePoint.date}</span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400">
                  Day:{" "}
                  <strong
                    className={`font-mono-num ${
                      activePoint.daily >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {activePoint.daily >= 0 ? "+" : ""}₹{activePoint.daily.toFixed(2)}
                  </strong>
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400">
                  Cumulative:{" "}
                  <strong
                    className={`font-mono-num ${
                      activePoint.cumulative >= 0 ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {activePoint.cumulative >= 0 ? "+" : ""}₹{activePoint.cumulative.toFixed(2)}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPending((prev) => !prev)}
          className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all font-medium ${
            showPending
              ? "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
              : "bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          {showPending ? "Showing: All (incl. Pending)" : "Showing: Approved Only"}
        </button>
      </div>

      <div className="relative w-full h-48">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="equityAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Zero baseline */}
          <line
            x1={padX}
            y1={zeroY}
            x2={width - padX}
            y2={zeroY}
            stroke="rgba(148, 163, 184, 0.2)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {/* Area fill */}
          {series.length > 1 && <path d={areaPath} fill="url(#equityAreaGrad)" />}

          {/* Animated Curve */}
          {series.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-draw-line"
            />
          )}

          {/* Hover vertical guide */}
          {hoveredIdx !== null && series[hoveredIdx] && (
            <line
              x1={getX(hoveredIdx)}
              y1={padY}
              x2={getX(hoveredIdx)}
              y2={height - padY}
              stroke="rgba(148, 163, 184, 0.25)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Data Points */}
          {series.map((pt, i) => {
            const cx = getX(i);
            const cy = getY(pt.cumulative);
            const isHovered = hoveredIdx === i;
            const isPending = pt.status !== "approved";
            const ptColor = pt.daily >= 0 ? "#34d399" : "#fb7185";
            return (
              <g
                key={pt.id}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={cx} cy={cy} r={16} fill="transparent" />
                {isHovered && (
                  <circle cx={cx} cy={cy} r={9} fill={ptColor} fillOpacity="0.2" />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : 4}
                  fill={isPending ? "#fbbf24" : ptColor}
                  stroke="#070c16"
                  strokeWidth="2"
                  className="transition-all duration-150"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
