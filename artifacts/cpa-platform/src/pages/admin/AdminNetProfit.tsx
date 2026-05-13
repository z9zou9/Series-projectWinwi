import { AppLayout } from "@/components/layout/AppLayout";
import { useState, useEffect, useCallback } from "react";
import {
  TrendingUp, DollarSign, BarChart3, Calendar, RefreshCw,
  ArrowLeftRight, AlertCircle, Info,
} from "lucide-react";

const API_BASE = `${import.meta.env.BASE_URL}api`.replace(/\/+/g, "/").replace(/^\//, "/");

const NETWORK_LABELS: Record<string, { name: string; color: string }> = {
  adtowall:    { name: "AdTowall",    color: "#06b6d4" },
  offery:      { name: "Offery",      color: "#00f0c8" },
  pixylabs:    { name: "Pixylabs",    color: "#f97316" },
  adswedmedia: { name: "Adswedmedia", color: "#3b82f6" },
  ovnix:       { name: "Ovnix",       color: "#f59e0b" },
  zadfly:      { name: "Zadfly",      color: "#a855f7" },
  taskwall:    { name: "Taskwall",    color: "#1da1f2" },
  upwall:      { name: "UpWall",      color: "#22c55e" },
  playtime:    { name: "Playtime",    color: "#a855f7" },
  clickwall:   { name: "Clickwall",   color: "#f97316" },
  pubscale:    { name: "PubScale",    color: "#14b8a6" },
  gemiad:      { name: "GemiAd",     color: "#7c3aed" },
  flexwall:    { name: "FlexWall",    color: "#ec4899" },
  mmwall:      { name: "MMWall",      color: "#0ea5e9" },
  adtogame:    { name: "AdToGame",    color: "#10b981" },
};

function fmtUsd(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type PeriodKey = "today" | "week" | "month" | "alltime" | "custom";

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today",   label: "Today" },
  { key: "week",    label: "This Week" },
  { key: "month",   label: "This Month" },
  { key: "alltime", label: "All Time" },
  { key: "custom",  label: "Custom" },
];

type NetworkRow = {
  network: string;
  rate: number;
  conversions: number;
  netEarned: number;
  grossRevenue: number;
  profit: number;
  margin: number;
};

type ProfitData = {
  period: string;
  from: string;
  to: string;
  networks: NetworkRow[];
  totals: {
    conversions: number;
    netEarned: number;
    grossRevenue: number;
    profit: number;
    margin: number;
  };
  withdrawalsApproved: number;
  netAfterWithdrawals: number;
};

export default function AdminNetProfit() {
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [profitData, setProfitData] = useState<ProfitData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfit = useCallback(async (p = period, cf = customFrom, ct = customTo) => {
    setLoading(true);
    setError(null);
    try {
      let url = `${API_BASE}/admin/net-profit?period=${p}`;
      if (p === "custom") {
        if (!cf || !ct) { setError("Select both dates for custom range"); setLoading(false); return; }
        url += `&from=${cf}&to=${ct}`;
      }
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to load");
      setProfitData(await res.json() as ProfitData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profit data");
    } finally {
      setLoading(false);
    }
  }, [period, customFrom, customTo]);

  useEffect(() => { fetchProfit("month"); }, []);

  function handlePeriod(p: PeriodKey) {
    setPeriod(p);
    if (p !== "custom") fetchProfit(p);
  }

  return (
    <AppLayout requireAdmin>
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg,#22c55e,#06b6d4)" }}
          >
            <TrendingUp size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Net Profit</h1>
            <p className="text-sm text-white/50">Your gross revenue, user payouts, and platform margin per network</p>
          </div>
        </div>

        {/* Info */}
        <div
          className="flex items-start gap-3 p-4 rounded-xl"
          style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.22)" }}
        >
          <Info size={15} className="text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-xs text-white/65 leading-relaxed">
            Formula: if a network rate is <span className="text-white/90 font-mono">70%</span> and the user earned{" "}
            <span className="text-white/90 font-mono">$5</span>, the 100% gross = <span className="text-white/90 font-mono">($5 × 100) ÷ 70 = $7.14</span>.
            Your profit = <span className="text-emerald-400 font-mono">$7.14 − $5 = $2.14</span>.
            Gross is back-calculated from current configured rates.
          </p>
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map(p => (
            <button
              key={p.key}
              onClick={() => handlePeriod(p.key)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                period === p.key
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-white/5 text-gray-400 hover:text-white border border-white/8"
              }`}
            >
              {p.label}
            </button>
          ))}

          {period === "custom" && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                <Calendar size={12} className="text-gray-500" />
                <input
                  type="date"
                  value={customFrom}
                  onChange={e => setCustomFrom(e.target.value)}
                  className="bg-transparent text-xs text-white outline-none [color-scheme:dark] w-28"
                />
              </div>
              <span className="text-gray-600 text-xs">→</span>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
                <Calendar size={12} className="text-gray-500" />
                <input
                  type="date"
                  value={customTo}
                  onChange={e => setCustomTo(e.target.value)}
                  className="bg-transparent text-xs text-white outline-none [color-scheme:dark] w-28"
                />
              </div>
              <button
                onClick={() => fetchProfit("custom", customFrom, customTo)}
                className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-sm font-medium hover:bg-emerald-500/30 transition-colors"
              >
                Apply
              </button>
            </div>
          )}

          <button
            onClick={() => fetchProfit(period, customFrom, customTo)}
            className="ml-auto p-2 rounded-xl bg-white/5 text-gray-400 hover:text-white border border-white/8 transition-colors"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-400 text-sm p-3 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        {loading && !profitData ? (
          <div className="py-20 text-center text-gray-500 text-sm">Loading…</div>
        ) : profitData ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: "Gross Revenue",
                  value: fmtUsd(profitData.totals.grossRevenue),
                  sub: `${profitData.totals.conversions.toLocaleString()} conversions`,
                  color: "#06b6d4",
                  icon: <BarChart3 size={16} />,
                },
                {
                  label: "User Payouts",
                  value: fmtUsd(profitData.totals.netEarned),
                  sub: `${(100 - profitData.totals.margin).toFixed(1)}% of gross`,
                  color: "#a855f7",
                  icon: <DollarSign size={16} />,
                },
                {
                  label: "Platform Profit",
                  value: fmtUsd(profitData.totals.profit),
                  sub: `${profitData.totals.margin.toFixed(1)}% margin`,
                  color: "#22c55e",
                  icon: <TrendingUp size={16} />,
                },
                {
                  label: "Net Cash Flow",
                  value: fmtUsd(profitData.totals.grossRevenue - profitData.withdrawalsApproved),
                  sub: `${fmtUsd(profitData.withdrawalsApproved)} paid out`,
                  color: (profitData.totals.grossRevenue - profitData.withdrawalsApproved) >= 0 ? "#22c55e" : "#ef4444",
                  icon: <ArrowLeftRight size={16} />,
                },
              ].map(card => (
                <div
                  key={card.label}
                  className="p-5 rounded-2xl"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.09)",
                  }}
                >
                  <div className="flex items-center gap-2 mb-3" style={{ color: card.color }}>
                    {card.icon}
                    <span className="text-[11px] font-semibold uppercase tracking-wide">{card.label}</span>
                  </div>
                  <div className="text-2xl font-bold text-white tabular-nums">{card.value}</div>
                  <div className="text-xs text-gray-500 mt-1">{card.sub}</div>
                </div>
              ))}
            </div>

            {/* Per-network table */}
            <div
              className="rounded-2xl overflow-hidden"
              style={{ border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <div className="px-5 py-4 border-b border-white/8 flex items-center gap-2">
                <BarChart3 size={15} className="text-cyan-400" />
                <span className="text-sm font-semibold text-white">Breakdown by Network</span>
              </div>

              {profitData.networks.length === 0 ? (
                <div className="py-12 text-center text-gray-500 text-sm">
                  No conversions found in this period
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr
                        className="text-left"
                        style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}
                      >
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium">Network</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">Rate</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">Conversions</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">Gross Revenue</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">User Earned</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">Your Profit</th>
                        <th className="px-5 py-3 text-xs text-gray-400 font-medium text-right">Margin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profitData.networks.map(row => {
                        const meta = NETWORK_LABELS[row.network] ?? { name: row.network, color: "#94a3b8" };
                        return (
                          <tr
                            key={row.network}
                            className="transition-colors hover:bg-white/[0.025]"
                            style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ background: meta.color, boxShadow: `0 0 6px ${meta.color}80` }}
                                />
                                <span className="font-medium text-white">{meta.name}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <span className="text-xs font-mono text-gray-300">{row.rate}%</span>
                            </td>
                            <td className="px-5 py-3.5 text-right text-sm text-gray-300 tabular-nums">
                              {row.conversions.toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-cyan-400 tabular-nums text-sm">
                              {fmtUsd(row.grossRevenue)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-gray-400 tabular-nums text-sm">
                              {fmtUsd(row.netEarned)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono tabular-nums text-sm">
                              <span className={row.profit >= 0 ? "text-emerald-400" : "text-red-400"}>
                                {row.profit >= 0 ? "+" : ""}{fmtUsd(row.profit)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold tabular-nums"
                                style={{
                                  background: row.margin >= 20
                                    ? "rgba(34,197,94,0.15)"
                                    : row.margin >= 5
                                    ? "rgba(6,182,212,0.15)"
                                    : "rgba(148,163,184,0.10)",
                                  color: row.margin >= 20
                                    ? "#4ade80"
                                    : row.margin >= 5
                                    ? "#22d3ee"
                                    : "#94a3b8",
                                }}
                              >
                                {row.margin.toFixed(1)}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: "rgba(255,255,255,0.03)", borderTop: "1px solid rgba(255,255,255,0.10)" }}>
                        <td className="px-5 py-3.5 text-sm font-bold text-white" colSpan={2}>Total</td>
                        <td className="px-5 py-3.5 text-right text-sm font-bold text-white tabular-nums">
                          {profitData.totals.conversions.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-cyan-400 tabular-nums text-sm">
                          {fmtUsd(profitData.totals.grossRevenue)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-gray-300 tabular-nums text-sm">
                          {fmtUsd(profitData.totals.netEarned)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-sm">
                          <span className={profitData.totals.profit >= 0 ? "text-emerald-400" : "text-red-400"}>
                            {profitData.totals.profit >= 0 ? "+" : ""}{fmtUsd(profitData.totals.profit)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold"
                            style={{ background: "rgba(34,197,94,0.15)", color: "#4ade80" }}
                          >
                            {profitData.totals.margin.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Footnote */}
            <div
              className="flex items-start gap-3 p-4 rounded-xl text-sm"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <ArrowLeftRight size={14} className="text-gray-500 mt-0.5 shrink-0" />
              <p className="text-gray-400 leading-relaxed">
                <span className="text-white font-semibold">Net Cash Flow</span>
                {" "}= Gross Revenue received from networks − real cash paid out to users ·{" "}
                <span className="text-white font-semibold">{fmtUsd(profitData.withdrawalsApproved)}</span>
                {" "}withdrawn this period ·{" "}
                <span className="text-white/50">Platform Profit is your true margin (gross − user share) · gross is back-calculated from current rates</span>
              </p>
            </div>
          </>
        ) : null}

      </div>
    </AppLayout>
  );
}
