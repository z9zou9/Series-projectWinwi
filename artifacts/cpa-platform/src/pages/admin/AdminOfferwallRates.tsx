import { AppLayout } from "@/components/layout/AppLayout";
import { useState, useEffect, useCallback } from "react";
import {
  Gauge, Save, RotateCcw, Info, AlertCircle, CheckCircle2,
  TrendingUp, DollarSign, BarChart3, Calendar, RefreshCw, ChevronDown,
} from "lucide-react";

const API_BASE = `${import.meta.env.BASE_URL}api`.replace(/\/+/g, "/").replace(/^\//, "/");

type RatesMap = Record<string, number>;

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
  flexwall:    { name: "FlexWall",    color: "#ec4899" },
  mmwall:      { name: "MMWall",      color: "#0ea5e9" },
  adtogame:    { name: "AdToGame",    color: "#10b981" },
};

function clampPct(v: number): number {
  if (!isFinite(v)) return 100;
  return Math.max(0, Math.min(100, Math.round(v * 100) / 100));
}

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

export default function AdminOfferwallRates() {
  // ── Rates state ───────────────────────────────────────────────────────────
  const [saved, setSaved] = useState<RatesMap>({});
  const [draft, setDraft] = useState<RatesMap>({});
  const [networks, setNetworks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/admin/offerwall-rates`, { credentials: "include" })
      .then(async r => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Failed to load rates");
        return r.json() as Promise<{ rates: RatesMap; networks: string[] }>;
      })
      .then(data => {
        setSaved(data.rates);
        setDraft(data.rates);
        setNetworks(data.networks);
        setLoading(false);
      })
      .catch(err => {
        setError(err instanceof Error ? err.message : "Could not load rates");
        setLoading(false);
      });
  }, []);

  const isDirty = networks.some(net => (saved[net] ?? 100) !== (draft[net] ?? 100));

  function updateRate(net: string, value: number) {
    setDraft(prev => ({ ...prev, [net]: clampPct(value) }));
  }
  function resetRow(net: string) {
    setDraft(prev => ({ ...prev, [net]: saved[net] ?? 100 }));
  }
  function resetAll() { setDraft(saved); }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const changed: RatesMap = {};
      for (const net of networks) {
        const s = saved[net] ?? 100;
        const d = draft[net] ?? 100;
        if (s !== d) changed[net] = d;
      }
      if (Object.keys(changed).length === 0) { setSaving(false); return; }
      const res = await fetch(`${API_BASE}/admin/offerwall-rates`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rates: changed }),
      });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to save");
      }
      const data = await res.json() as { rates: RatesMap };
      setSaved(data.rates);
      setDraft(data.rates);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
      fetchProfit(); // refresh profit after rate change
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // ── Net Profit state ──────────────────────────────────────────────────────
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [profitData, setProfitData] = useState<ProfitData | null>(null);
  const [profitLoading, setProfitLoading] = useState(false);
  const [profitError, setProfitError] = useState<string | null>(null);

  const fetchProfit = useCallback(async (p = period, cf = customFrom, ct = customTo) => {
    setProfitLoading(true);
    setProfitError(null);
    try {
      let url = `${API_BASE}/admin/net-profit?period=${p}`;
      if (p === "custom") {
        if (!cf || !ct) { setProfitError("Select both dates for custom range"); setProfitLoading(false); return; }
        url += `&from=${cf}&to=${ct}`;
      }
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to load");
      setProfitData(await res.json() as ProfitData);
    } catch (err) {
      setProfitError(err instanceof Error ? err.message : "Could not load profit data");
    } finally {
      setProfitLoading(false);
    }
  }, [period, customFrom, customTo]);

  useEffect(() => { fetchProfit(); }, []);

  function handlePeriod(p: PeriodKey) {
    setPeriod(p);
    if (p !== "custom") fetchProfit(p);
  }

  return (
    <AppLayout requireAdmin>
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">

        {/* ── Header ── */}
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg,#06b6d4,#a855f7)" }}
          >
            <Gauge size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white truncate">Offerwall Rates & Profit</h1>
            <p className="text-sm text-white/50">Set network payout splits and track your revenue</p>
          </div>
        </div>

        {/* ── Info banner ── */}
        <div
          className="flex items-start gap-3 p-4 rounded-xl"
          style={{ background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.25)" }}
        >
          <Info size={16} className="text-cyan-400 mt-0.5 shrink-0" />
          <p className="text-xs text-white/70 leading-relaxed">
            Each network's percentage is the share you pass to users. Example: set{" "}
            <span className="font-mono text-white/90">AdToGame to 70%</span> and a $10 offer credits
            the user $7.00 — you keep $3.00. Net Profit below back-calculates gross revenue using these
            rates on all conversions.
          </p>
        </div>

        {error && (
          <div
            className="flex items-start gap-3 p-3 rounded-lg"
            style={{ background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.30)" }}
          >
            <AlertCircle size={16} className="text-red-400 mt-0.5 shrink-0" />
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {/* ── Rate sliders ── */}
        {loading ? (
          <div className="flex items-center justify-center py-12 text-white/40 text-sm">Loading rates…</div>
        ) : networks.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <Gauge size={15} className="text-cyan-400" />
              <span className="text-sm font-semibold text-white">Network Split Rates</span>
            </div>
            {networks.map(net => {
              const meta = NETWORK_LABELS[net] ?? { name: net, color: "#94a3b8" };
              const d = draft[net] ?? 100;
              const s = saved[net] ?? 100;
              const rowDirty = s !== d;
              const trackColor =
                d >= 90 ? "#22c55e" :
                d >= 60 ? "#06b6d4" :
                d >= 30 ? "#f59e0b" :
                "#ef4444";
              return (
                <div
                  key={net}
                  className="p-3 rounded-xl transition-colors"
                  style={{
                    background: rowDirty ? "rgba(168,85,247,0.06)" : "rgba(255,255,255,0.03)",
                    border: `1px solid ${rowDirty ? "rgba(168,85,247,0.30)" : "rgba(255,255,255,0.06)"}`,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2.5 w-36 shrink-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}80` }} />
                      <span className="text-sm font-bold text-white truncate">{meta.name}</span>
                    </div>
                    <input
                      type="range" min={0} max={100} step={1} value={d}
                      onChange={e => updateRate(net, Number(e.target.value))}
                      className="flex-1 accent-cyan-400" style={{ accentColor: trackColor }}
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number" min={0} max={100} step={0.1} value={d}
                        onChange={e => updateRate(net, Number(e.target.value))}
                        className="w-16 px-2 py-1 rounded-md text-sm font-mono text-right bg-black/40 border border-white/10 text-white focus:border-cyan-400/60 focus:outline-none"
                      />
                      <span className="text-sm font-bold" style={{ color: trackColor }}>%</span>
                    </div>
                    <button
                      onClick={() => resetRow(net)}
                      disabled={!rowDirty}
                      className="shrink-0 w-8 h-8 rounded-md flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Reset row"
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                  <div className="ml-[156px] mt-1.5 text-[10px] text-white/40 font-mono">
                    $1.00 offer → user gets{" "}
                    <span className="text-white/70">${(d / 100).toFixed(2)}</span>
                    {" "}· you keep{" "}
                    <span className="text-emerald-400/80">${((100 - d) / 100).toFixed(2)}</span>
                    {rowDirty && <span className="ml-2 text-purple-400">(was ${(s / 100).toFixed(2)})</span>}
                  </div>
                </div>
              );
            })}

            {/* Save bar */}
            <div className="flex items-center justify-end gap-3 pt-2">
              {savedToast && (
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
                  <CheckCircle2 size={14} /> Saved
                </div>
              )}
              <button
                onClick={resetAll}
                disabled={!isDirty || saving}
                className="px-3 py-2 rounded-xl text-xs font-bold text-white/70 hover:text-white border border-white/10 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                Discard
              </button>
              <button
                onClick={handleSave}
                disabled={!isDirty || saving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all"
                style={{
                  background: isDirty ? "linear-gradient(135deg, #06b6d4, #a855f7)" : "rgba(255,255,255,0.08)",
                  opacity: !isDirty || saving ? 0.5 : 1,
                  cursor: !isDirty || saving ? "not-allowed" : "pointer",
                  boxShadow: isDirty ? "0 4px 24px rgba(168,85,247,0.35)" : "none",
                }}
              >
                <Save size={15} />
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        )}

        {/* ── Net Profit Analytics ── */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
          {/* Section header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-400" />
              <span className="text-sm font-semibold text-white">Net Profit Analytics</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fetchProfit(period, customFrom, customTo)}
                className="p-1.5 rounded-lg bg-white/5 text-gray-400 hover:text-white transition-colors"
                title="Refresh"
              >
                <RefreshCw size={14} className={profitLoading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Period selector */}
            <div className="flex flex-wrap items-center gap-2">
              {PERIODS.map(p => (
                <button
                  key={p.key}
                  onClick={() => handlePeriod(p.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    period === p.key
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-white/5 text-gray-400 hover:text-white border border-transparent"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {period === "custom" && (
                <div className="flex items-center gap-2 ml-1">
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/5 border border-white/10">
                    <Calendar size={12} className="text-gray-500" />
                    <input
                      type="date"
                      value={customFrom}
                      onChange={e => setCustomFrom(e.target.value)}
                      className="bg-transparent text-xs text-white outline-none [color-scheme:dark] w-28"
                    />
                  </div>
                  <span className="text-gray-600 text-xs">→</span>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/5 border border-white/10">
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
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-medium hover:bg-emerald-500/30 transition-colors"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            {profitError && (
              <div className="flex items-center gap-2 text-red-400 text-xs p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <AlertCircle size={13} /> {profitError}
              </div>
            )}

            {profitLoading && !profitData ? (
              <div className="py-10 text-center text-gray-500 text-sm">Loading…</div>
            ) : profitData ? (
              <>
                {/* Summary cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Gross Revenue",
                      value: fmtUsd(profitData.totals.grossRevenue),
                      sub: `${profitData.totals.conversions} conversions`,
                      color: "#06b6d4",
                      icon: <BarChart3 size={14} />,
                    },
                    {
                      label: "User Payouts",
                      value: fmtUsd(profitData.totals.netEarned),
                      sub: `${profitData.totals.margin.toFixed(1)}% kept`,
                      color: "#a855f7",
                      icon: <DollarSign size={14} />,
                    },
                    {
                      label: "Platform Profit",
                      value: fmtUsd(profitData.totals.profit),
                      sub: `from conversions`,
                      color: "#22c55e",
                      icon: <TrendingUp size={14} />,
                    },
                    {
                      label: "After Withdrawals",
                      value: fmtUsd(profitData.netAfterWithdrawals),
                      sub: `${fmtUsd(profitData.withdrawalsApproved)} paid out`,
                      color: profitData.netAfterWithdrawals >= 0 ? "#22c55e" : "#ef4444",
                      icon: <ChevronDown size={14} />,
                    },
                  ].map(card => (
                    <div
                      key={card.label}
                      className="p-4 rounded-xl"
                      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                    >
                      <div className="flex items-center gap-1.5 mb-2" style={{ color: card.color }}>
                        {card.icon}
                        <span className="text-[10px] font-medium uppercase tracking-wide">{card.label}</span>
                      </div>
                      <div className="text-lg font-bold text-white tabular-nums">{card.value}</div>
                      <div className="text-[10px] text-gray-500 mt-0.5">{card.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Per-network breakdown */}
                {profitData.networks.length === 0 ? (
                  <div className="py-8 text-center text-gray-500 text-sm">No conversions in this period</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-white/8" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/8 text-left" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium">Network</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Rate</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Conversions</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Gross Revenue</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">User Earned</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Platform Profit</th>
                          <th className="px-4 py-3 text-xs text-gray-400 font-medium text-right">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {profitData.networks.map(row => {
                          const meta = NETWORK_LABELS[row.network] ?? { name: row.network, color: "#94a3b8" };
                          return (
                            <tr key={row.network} className="hover:bg-white/[0.02] transition-colors">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: meta.color }} />
                                  <span className="text-sm font-medium text-white">{meta.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="text-xs font-mono text-gray-300">{row.rate}%</span>
                              </td>
                              <td className="px-4 py-3 text-right text-xs text-gray-300 tabular-nums">
                                {row.conversions.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-xs font-mono text-cyan-400 tabular-nums">
                                {fmtUsd(row.grossRevenue)}
                              </td>
                              <td className="px-4 py-3 text-right text-xs font-mono text-gray-400 tabular-nums">
                                {fmtUsd(row.netEarned)}
                              </td>
                              <td className="px-4 py-3 text-right text-xs font-mono tabular-nums">
                                <span className={row.profit >= 0 ? "text-emerald-400" : "text-red-400"}>
                                  {row.profit >= 0 ? "+" : ""}{fmtUsd(row.profit)}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums"
                                  style={{
                                    background: row.margin >= 20
                                      ? "rgba(34,197,94,0.15)"
                                      : row.margin >= 5
                                      ? "rgba(6,182,212,0.15)"
                                      : "rgba(148,163,184,0.12)",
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
                        <tr className="border-t border-white/10 bg-white/[0.025]">
                          <td className="px-4 py-3 text-xs font-bold text-white" colSpan={2}>Total</td>
                          <td className="px-4 py-3 text-right text-xs font-bold text-white tabular-nums">
                            {profitData.totals.conversions.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-bold text-cyan-400 tabular-nums">
                            {fmtUsd(profitData.totals.grossRevenue)}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-bold text-gray-300 tabular-nums">
                            {fmtUsd(profitData.totals.netEarned)}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-bold tabular-nums">
                            <span className={profitData.totals.profit >= 0 ? "text-emerald-400" : "text-red-400"}>
                              {profitData.totals.profit >= 0 ? "+" : ""}{fmtUsd(profitData.totals.profit)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold"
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

                {/* Withdrawals note */}
                <div
                  className="flex items-start gap-3 p-3 rounded-xl text-xs"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                >
                  <DollarSign size={13} className="text-gray-500 mt-0.5 shrink-0" />
                  <div className="text-gray-400 leading-relaxed">
                    <span className="text-white font-medium">{fmtUsd(profitData.withdrawalsApproved)}</span>
                    {" "}withdrawn by users in this period ·{" "}
                    <span className={profitData.netAfterWithdrawals >= 0 ? "text-emerald-400 font-medium" : "text-red-400 font-medium"}>
                      {fmtUsd(profitData.netAfterWithdrawals)} net
                    </span>
                    {" "}after payouts · gross revenue back-calculated from current rates
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
