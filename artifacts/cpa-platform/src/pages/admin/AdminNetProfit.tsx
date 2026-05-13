import { AppLayout } from "@/components/layout/AppLayout";
import { useState, useEffect, useCallback } from "react";
import {
  TrendingUp, DollarSign, BarChart3, Calendar, RefreshCw,
  ArrowLeftRight, AlertCircle, Info, Scissors,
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
  gemiad:      { name: "GemiAd",      color: "#7c3aed" },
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
  deductionPct: number;
  deductionAmount: number;
  realProfit: number;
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
    totalDeduction: number;
    realProfit: number;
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

  const totals = profitData?.totals;

  return (
    <AppLayout requireAdmin>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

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
            <p className="text-sm text-white/50">Gross revenue, network deductions, user payouts and real net profit per network</p>
          </div>
        </div>

        {/* Info */}
        <div
          className="flex items-start gap-3 p-4 rounded-xl"
          style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.22)" }}
        >
          <Info size={15} className="text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-xs text-white/65 leading-relaxed">
            <span className="text-white/90 font-semibold">Gross Revenue</span> is back-calculated from user earnings ÷ share rate.{" "}
            <span className="text-white/90 font-semibold">Network Deduction</span> is the platform fee the network charges (% of gross) — set it per network in{" "}
            <a href="/admin/offerwall-rates" className="text-emerald-400 underline underline-offset-2">Offerwall Rates</a>.{" "}
            <span className="text-white/90 font-semibold">Real Net Profit</span> = Gross − User Payouts − Network Fees.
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
        ) : profitData && totals ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Gross Revenue */}
              <div className="p-4 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)" }}>
                <div className="flex items-center gap-2 mb-2.5" style={{ color: "#06b6d4" }}>
                  <BarChart3 size={15} />
                  <span className="text-[10px] font-semibold uppercase tracking-wide">Gross Revenue</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums">{fmtUsd(totals.grossRevenue)}</div>
                <div className="text-xs text-gray-500 mt-1">{totals.conversions.toLocaleString()} conversions</div>
              </div>

              {/* User Payouts */}
              <div className="p-4 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)" }}>
                <div className="flex items-center gap-2 mb-2.5" style={{ color: "#a855f7" }}>
                  <DollarSign size={15} />
                  <span className="text-[10px] font-semibold uppercase tracking-wide">User Payouts</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums">{fmtUsd(totals.netEarned)}</div>
                <div className="text-xs text-gray-500 mt-1">{(100 - totals.margin).toFixed(1)}% of gross</div>
              </div>

              {/* Network Fees */}
              <div className="p-4 rounded-2xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.20)" }}>
                <div className="flex items-center gap-2 mb-2.5" style={{ color: "#f87171" }}>
                  <Scissors size={15} />
                  <span className="text-[10px] font-semibold uppercase tracking-wide">Network Fees</span>
                </div>
                <div className="text-xl font-bold text-red-300 tabular-nums">−{fmtUsd(totals.totalDeduction)}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {totals.grossRevenue > 0
                    ? ((totals.totalDeduction / totals.grossRevenue) * 100).toFixed(1)
                    : "0.0"}% of gross
                </div>
              </div>

              {/* Raw Margin */}
              <div className="p-4 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)" }}>
                <div className="flex items-center gap-2 mb-2.5" style={{ color: "#94a3b8" }}>
                  <TrendingUp size={15} />
                  <span className="text-[10px] font-semibold uppercase tracking-wide">Gross Margin</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums">{fmtUsd(totals.profit)}</div>
                <div className="text-xs text-gray-500 mt-1">{totals.margin.toFixed(1)}% before fees</div>
              </div>

              {/* Real Net Profit */}
              <div
                className="p-4 rounded-2xl lg:col-span-1 col-span-2"
                style={{
                  background: totals.realProfit >= 0 ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.10)",
                  border: `1px solid ${totals.realProfit >= 0 ? "rgba(34,197,94,0.30)" : "rgba(239,68,68,0.30)"}`,
                }}
              >
                <div className="flex items-center gap-2 mb-2.5" style={{ color: totals.realProfit >= 0 ? "#22c55e" : "#ef4444" }}>
                  <ArrowLeftRight size={15} />
                  <span className="text-[10px] font-semibold uppercase tracking-wide">Real Net Profit</span>
                </div>
                <div
                  className="text-xl font-bold tabular-nums"
                  style={{ color: totals.realProfit >= 0 ? "#4ade80" : "#f87171" }}
                >
                  {totals.realProfit >= 0 ? "+" : ""}{fmtUsd(totals.realProfit)}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {totals.grossRevenue > 0
                    ? ((totals.realProfit / totals.grossRevenue) * 100).toFixed(1)
                    : "0.0"}% true margin
                </div>
              </div>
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
                      <tr className="text-left" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium">Network</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Share</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Conv.</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Gross Rev.</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">User Earned</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">
                          <span className="text-red-400/80">Deduction</span>
                        </th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Gross Profit</th>
                        <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">
                          <span className="text-emerald-400">Real Profit</span>
                        </th>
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
                            {/* Network */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ background: meta.color, boxShadow: `0 0 6px ${meta.color}80` }}
                                />
                                <span className="font-medium text-white">{meta.name}</span>
                              </div>
                            </td>
                            {/* Share rate */}
                            <td className="px-4 py-3.5 text-right">
                              <span className="text-xs font-mono text-gray-300">{row.rate}%</span>
                            </td>
                            {/* Conversions */}
                            <td className="px-4 py-3.5 text-right text-sm text-gray-300 tabular-nums">
                              {row.conversions.toLocaleString()}
                            </td>
                            {/* Gross Revenue */}
                            <td className="px-4 py-3.5 text-right font-mono text-cyan-400 tabular-nums text-sm">
                              {fmtUsd(row.grossRevenue)}
                            </td>
                            {/* User Earned */}
                            <td className="px-4 py-3.5 text-right font-mono text-gray-400 tabular-nums text-sm">
                              {fmtUsd(row.netEarned)}
                            </td>
                            {/* Deduction */}
                            <td className="px-4 py-3.5 text-right tabular-nums text-sm">
                              {row.deductionPct > 0 ? (
                                <div className="flex flex-col items-end gap-0.5">
                                  <span className="font-mono text-red-400">−{fmtUsd(row.deductionAmount)}</span>
                                  <span className="text-[10px] text-red-400/60 font-mono">{row.deductionPct}%</span>
                                </div>
                              ) : (
                                <span className="text-gray-600 text-xs">—</span>
                              )}
                            </td>
                            {/* Gross Profit (before deduction) */}
                            <td className="px-4 py-3.5 text-right font-mono tabular-nums text-sm text-gray-400">
                              {fmtUsd(row.profit)}
                            </td>
                            {/* Real Profit */}
                            <td className="px-4 py-3.5 text-right font-mono tabular-nums text-sm">
                              <span className={row.realProfit >= 0 ? "text-emerald-400" : "text-red-400"}>
                                {row.realProfit >= 0 ? "+" : ""}{fmtUsd(row.realProfit)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: "rgba(255,255,255,0.03)", borderTop: "1px solid rgba(255,255,255,0.10)" }}>
                        <td className="px-4 py-3.5 text-sm font-bold text-white" colSpan={2}>Total</td>
                        <td className="px-4 py-3.5 text-right text-sm font-bold text-white tabular-nums">
                          {totals.conversions.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-cyan-400 tabular-nums text-sm">
                          {fmtUsd(totals.grossRevenue)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-gray-300 tabular-nums text-sm">
                          {fmtUsd(totals.netEarned)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-red-400 tabular-nums text-sm">
                          {totals.totalDeduction > 0 ? `−${fmtUsd(totals.totalDeduction)}` : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-gray-400 tabular-nums text-sm">
                          {fmtUsd(totals.profit)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-sm">
                          <span className={totals.realProfit >= 0 ? "text-emerald-400" : "text-red-400"}>
                            {totals.realProfit >= 0 ? "+" : ""}{fmtUsd(totals.realProfit)}
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Formula footnote */}
            <div
              className="flex items-start gap-3 p-4 rounded-xl text-sm"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <ArrowLeftRight size={14} className="text-gray-500 mt-0.5 shrink-0" />
              <p className="text-gray-400 leading-relaxed">
                <span className="text-white font-semibold">Real Net Profit</span>
                {" "}= Gross Revenue − User Payouts − Network Fees ·{" "}
                <span className="text-white font-semibold">Net Cash Flow</span>
                {" "}= Real Profit − approved withdrawals ({fmtUsd(profitData.withdrawalsApproved)} this period) ·{" "}
                <span className="text-white/50">Gross is back-calculated from current rates · Set network fees in{" "}
                  <a href="/admin/offerwall-rates" className="text-cyan-400 underline underline-offset-2">Offerwall Rates</a>
                </span>
              </p>
            </div>
          </>
        ) : null}

      </div>
    </AppLayout>
  );
}
