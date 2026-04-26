import React, { useState } from "react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, LineChart, Line, Legend,
} from "recharts";
import { Cpu, Activity, ShieldCheck, BookOpen, Loader2 } from "lucide-react";
import { runNoiseAnalysis } from "../services/api";

interface Props {
    qaoa_result: any | null;
    vqe_result:  any | null;
    dwave_result: any | null;
    isLoading: boolean;
}

type Tab = "circuit" | "measurements" | "noise" | "comparison";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "circuit",      label: "Circuit",      icon: <Cpu size={14} /> },
    { id: "measurements", label: "Measurements", icon: <Activity size={14} /> },
    { id: "noise",        label: "Noise Analysis", icon: <ShieldCheck size={14} /> },
    { id: "comparison",   label: "Algorithm Comparison", icon: <BookOpen size={14} /> },
];

function ExecutionBadge({ mode }: { mode: string }) {
    const isReal = mode === "real_hardware" || mode === "dwave_qpu";
    return (
        <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${
            isReal ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                   : "bg-gray-500/20 border-gray-600 text-gray-400"}`}>
            {isReal ? "Real QPU" : "Simulator"}
        </span>
    );
}

// ── Tab 1: Circuit ────────────────────────────────────────────────────────────
function CircuitTab({ qaoa, vqe, dwave }: { qaoa: any; vqe: any; dwave: any }) {
    const results = [
        { key: "QAOA",   r: qaoa,  color: "text-cyan-400" },
        { key: "VQE",    r: vqe,   color: "text-purple-400" },
        { key: "D-Wave", r: dwave, color: "text-amber-400" },
    ].filter(x => x.r);

    if (!results.length)
        return <p className="text-gray-500 text-sm">Run an optimization to see circuits.</p>;

    return (
        <div className="flex flex-col gap-6">
            {results.map(({ key, r, color }) => (
                <div key={key} className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                        <span className={`font-bold text-sm ${color}`}>{key}</span>
                        <ExecutionBadge mode={r.execution_mode ?? "simulator"} />
                        {r.n_qubits > 0 && (
                            <span className="text-xs text-gray-400">{r.n_qubits} qubits</span>
                        )}
                        {r.execution_time_seconds > 0 && (
                            <span className="text-xs text-gray-500">
                                {r.execution_time_seconds}s
                            </span>
                        )}
                        <span className="text-xs text-gray-500 ml-auto truncate max-w-[200px]"
                              title={r.backend_name}>{r.backend_name}</span>
                    </div>
                    {r.circuit_image_b64 ? (
                        <img
                            src={`data:image/png;base64,${r.circuit_image_b64}`}
                            alt={`${key} circuit`}
                            className="w-full rounded-lg border border-white/10"
                            style={{ maxHeight: 220, objectFit: "contain", background: "#0f172a" }}
                        />
                    ) : (
                        <div className="rounded-lg border border-white/10 bg-darkbg/60 p-4 text-xs text-gray-500 text-center">
                            {key === "D-Wave"
                                ? "D-Wave uses physical qubit annealing — no gate circuit to display."
                                : "Circuit diagram not available (fallback mode)."}
                        </div>
                    )}
                    {r.method_note && (
                        <p className="text-xs text-gray-500 mt-2">{r.method_note}</p>
                    )}
                </div>
            ))}
        </div>
    );
}

// ── Tab 2: Measurements ───────────────────────────────────────────────────────
function MeasurementsTab({ qaoa, vqe, dwave }: { qaoa: any; vqe: any; dwave: any }) {
    // QAOA shot distribution
    const qaoaDist = qaoa?.shot_distribution;
    const hasQaoa  = qaoaDist?.labels?.length > 0;

    // D-Wave energy landscape
    const energies   = dwave?.energy_landscape?.energies ?? [];
    const hasEnergy  = energies.length > 0;

    return (
        <div className="flex flex-col gap-6">
            {/* QAOA shot distribution */}
            <div>
                <h4 className="text-sm font-semibold text-cyan-400 mb-3">
                    QAOA — Shot Distribution
                </h4>
                {hasQaoa ? (
                    <div className="h-48 min-h-[192px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={qaoaDist.labels.map((l: string, i: number) => ({
                                label: l,
                                probability: qaoaDist.probabilities[i],
                                fval: qaoaDist.fval[i],
                            }))}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="label" tick={{ fill: "#9ca3af", fontSize: 10 }} />
                                <YAxis unit="%" tick={{ fill: "#9ca3af", fontSize: 10 }} />
                                <Tooltip
                                    contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }}
                                    formatter={(v: any, _: any, p: any) =>
                                        [`${v}% (fval: ${p.payload.fval})`, "Probability"]}
                                />
                                <Bar dataKey="probability" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <p className="text-gray-500 text-xs">
                        No shot data available{qaoa ? " (fallback mode)." : " — run QAOA first."}
                    </p>
                )}
            </div>

            {/* D-Wave energy landscape */}
            <div>
                <h4 className="text-sm font-semibold text-amber-400 mb-3">
                    D-Wave — Energy Landscape (top 50 samples)
                </h4>
                {hasEnergy ? (
                    <>
                        <div className="flex gap-4 text-xs text-gray-400 mb-2">
                            <span>Min: <b className="text-white">{dwave.energy_landscape.min_energy}</b></span>
                            <span>Mean: <b className="text-white">{dwave.energy_landscape.mean_energy}</b></span>
                            <span>Best: <b className="text-white">{dwave.best_energy}</b></span>
                        </div>
                        <div className="h-40 min-h-[160px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={energies.map((e: number, i: number) => ({ i: i + 1, energy: e }))}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis dataKey="i" tick={{ fill: "#9ca3af", fontSize: 9 }} label={{ value: "Sample rank", position: "insideBottom", fill: "#6b7280", fontSize: 10 }} />
                                    <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} />
                                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                                    <Bar dataKey="energy" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </>
                ) : (
                    <p className="text-gray-500 text-xs">
                        {dwave ? "No energy data available." : "Run D-Wave optimization first."}
                    </p>
                )}
            </div>
        </div>
    );
}

// ── Tab 3: Noise Analysis ────────────────────────────────────────────────────
function NoiseTab({ nQubits }: { nQubits: number }) {
    const [zneData,   setZneData]   = useState<any>(null);
    const [shotData,  setShotData]  = useState<any>(null);
    const [zneLoading,  setZneLoading]  = useState(false);
    const [shotLoading, setShotLoading] = useState(false);
    const [error, setError] = useState("");

    const runZne = async () => {
        setZneLoading(true); setError("");
        try { setZneData(await runNoiseAnalysis(nQubits, "zne")); }
        catch (e: any) { setError(e.message); }
        finally { setZneLoading(false); }
    };

    const runShots = async () => {
        setShotLoading(true); setError("");
        try { setShotData(await runNoiseAnalysis(nQubits, "shots")); }
        catch (e: any) { setError(e.message); }
        finally { setShotLoading(false); }
    };

    const zneChartData = zneData?.scale_factors?.map((s: number, i: number) => ({
        scale: `${s}×`,
        value: zneData.raw_values[i],
        ideal: i === zneData.scale_factors.length - 1 ? zneData.extrapolated_ideal : undefined,
    })) ?? [];

    const shotChartData = shotData?.shot_counts?.map((s: number, i: number) => ({
        shots: s,
        variance: shotData.variances[i],
        std: shotData.std_devs[i],
    })) ?? [];

    return (
        <div className="flex flex-col gap-6">
            {error && <p className="text-rose-400 text-xs">{error}</p>}

            {/* ZNE */}
            <div>
                <div className="flex items-center gap-3 mb-3">
                    <h4 className="text-sm font-semibold text-cyan-400">
                        Zero Noise Extrapolation (ZNE)
                    </h4>
                    <button onClick={runZne} disabled={zneLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40
                                   text-cyan-400 text-xs font-semibold hover:bg-cyan-500/30 disabled:opacity-50 transition">
                        {zneLoading ? <Loader2 size={12} className="animate-spin" /> : null}
                        {zneLoading ? "Running…" : "Run ZNE"}
                    </button>
                    {zneData?.noise_reduction_pct != null && (
                        <span className="text-xs text-emerald-400 font-semibold">
                            {zneData.noise_reduction_pct}% noise reduction estimated
                        </span>
                    )}
                </div>
                <p className="text-xs text-gray-500 mb-3">
                    Runs the circuit at 1×, 2×, 3× noise. Richardson extrapolation estimates the ideal zero-noise result.
                </p>
                {zneChartData.length > 0 && (
                    <div className="h-44 min-h-[176px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={zneChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="scale" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                                <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                                <Legend />
                                <Line type="monotone" dataKey="value" stroke="#06b6d4" strokeWidth={2} dot name="Noisy" />
                                <Line type="monotone" dataKey="ideal" stroke="#22c55e" strokeWidth={2} strokeDasharray="5 5" dot name="Extrapolated ideal" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>

            {/* Shot noise */}
            <div>
                <div className="flex items-center gap-3 mb-3">
                    <h4 className="text-sm font-semibold text-purple-400">Shot Noise Analysis</h4>
                    <button onClick={runShots} disabled={shotLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-500/40
                                   text-purple-400 text-xs font-semibold hover:bg-purple-500/30 disabled:opacity-50 transition">
                        {shotLoading ? <Loader2 size={12} className="animate-spin" /> : null}
                        {shotLoading ? "Running…" : "Run Shot Analysis"}
                    </button>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                    Variance ∝ 1/√shots. More measurements → more accurate estimates.
                </p>
                {shotChartData.length > 0 && (
                    <div className="h-44 min-h-[176px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={shotChartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="shots" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                                <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                                <Legend />
                                <Line type="monotone" dataKey="variance" stroke="#a855f7" strokeWidth={2} dot name="Variance" />
                                <Line type="monotone" dataKey="std" stroke="#e879f9" strokeWidth={1.5} strokeDasharray="4 4" dot name="Std Dev" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>
        </div>
    );
}

// ── Tab 4: Algorithm Comparison ──────────────────────────────────────────────
function ComparisonTab({ qaoa, vqe, dwave }: { qaoa: any; vqe: any; dwave: any }) {
    const table = [
        { prop: "Type",           qaoa: "Gate-based",      vqe: "Variational",       dwave: "Annealing" },
        { prop: "Circuit depth",  qaoa: "Medium (p layers)", vqe: "Low (hardware-eff)", dwave: "N/A (physical)" },
        { prop: "Noise tolerance", qaoa: "Low",             vqe: "Medium",            dwave: "High" },
        { prop: "Best for",       qaoa: "Combinatorial opt", vqe: "Ground state",      dwave: "Large QUBO" },
        { prop: "Maturity",       qaoa: "Research",         vqe: "Research",          dwave: "Commercial" },
        { prop: "Free hardware",  qaoa: "IBM Quantum",      vqe: "IBM Quantum",       dwave: "Leap (1 min/mo)" },
    ];

    const fmt = (v: number | undefined) => v != null ? (v * 100).toFixed(2) + "%" : "—";
    const fmtR = (v: number | undefined) => v != null ? v.toFixed(3) : "—";

    return (
        <div className="flex flex-col gap-5">
            {/* Property table */}
            <div className="overflow-x-auto">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-white/10 text-gray-400">
                            <th className="text-left py-2 pr-4">Property</th>
                            <th className="text-center py-2 pr-4 text-cyan-400">QAOA</th>
                            <th className="text-center py-2 pr-4 text-purple-400">VQE</th>
                            <th className="text-center py-2 text-amber-400">D-Wave</th>
                        </tr>
                    </thead>
                    <tbody>
                        {table.map(row => (
                            <tr key={row.prop} className="border-b border-white/5">
                                <td className="py-2 pr-4 text-gray-400 font-medium">{row.prop}</td>
                                <td className="text-center py-2 pr-4 text-gray-200">{row.qaoa}</td>
                                <td className="text-center py-2 pr-4 text-gray-200">{row.vqe}</td>
                                <td className="text-center py-2 text-gray-200">{row.dwave}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Current results comparison */}
            {(qaoa || vqe || dwave) && (
                <div>
                    <h4 className="text-sm font-semibold text-secondary mb-3">Current Run Results</h4>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-white/10 text-gray-400">
                                    <th className="text-left py-2 pr-4">Metric</th>
                                    <th className="text-center py-2 pr-4 text-cyan-400">QAOA</th>
                                    <th className="text-center py-2 pr-4 text-purple-400">VQE</th>
                                    <th className="text-center py-2 text-amber-400">D-Wave</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[
                                    { label: "Exp. Return", fn: (r: any) => fmt(r?.expected_return) },
                                    { label: "Risk (Vol)",  fn: (r: any) => fmt(r?.risk) },
                                    { label: "Sharpe",      fn: (r: any) => fmtR(r?.sharpe_ratio) },
                                    { label: "Exec Time",   fn: (r: any) => r?.execution_time_seconds != null ? `${r.execution_time_seconds}s` : "—" },
                                    { label: "Qubits",      fn: (r: any) => r?.n_qubits ? `${r.n_qubits}` : "—" },
                                    { label: "Mode",        fn: (r: any) => r?.execution_mode ?? "—" },
                                ].map(row => (
                                    <tr key={row.label} className="border-b border-white/5">
                                        <td className="py-2 pr-4 text-gray-400 font-medium">{row.label}</td>
                                        <td className="text-center py-2 pr-4 text-cyan-300">{row.fn(qaoa)}</td>
                                        <td className="text-center py-2 pr-4 text-purple-300">{row.fn(vqe)}</td>
                                        <td className="text-center py-2 text-amber-300">{row.fn(dwave)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Main panel ────────────────────────────────────────────────────────────────
const QuantumInsightsPanel: React.FC<Props> = ({ qaoa_result, vqe_result, dwave_result, isLoading }) => {
    const [activeTab, setActiveTab] = useState<Tab>("circuit");

    const nQubits = qaoa_result?.n_qubits || vqe_result?.n_qubits || 8;

    const hasAny = qaoa_result || vqe_result || dwave_result;

    return (
        <div className="glass-card p-6">
            <h3 className="text-xl font-semibold text-secondary mb-4">Quantum Insights</h3>

            {/* Tab bar */}
            <div className="flex gap-1 mb-6 flex-wrap">
                {TABS.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all
                            ${activeTab === t.id
                                ? "bg-primary/20 border border-primary text-white"
                                : "bg-darkbg/50 border border-gray-700 text-gray-400 hover:border-gray-500"}`}
                    >
                        {t.icon} {t.label}
                    </button>
                ))}
            </div>

            {isLoading && (
                <div className="flex items-center gap-2 text-gray-400 text-sm py-8 justify-center">
                    <Loader2 size={18} className="animate-spin" /> Running quantum optimization…
                </div>
            )}

            {!isLoading && !hasAny && activeTab !== "noise" && activeTab !== "comparison" && (
                <p className="text-gray-500 text-sm text-center py-8">
                    Run an optimization to see quantum insights.
                </p>
            )}

            {!isLoading && (
                <>
                    {activeTab === "circuit"      && <CircuitTab qaoa={qaoa_result} vqe={vqe_result} dwave={dwave_result} />}
                    {activeTab === "measurements" && <MeasurementsTab qaoa={qaoa_result} vqe={vqe_result} dwave={dwave_result} />}
                    {activeTab === "noise"        && <NoiseTab nQubits={nQubits} />}
                    {activeTab === "comparison"   && <ComparisonTab qaoa={qaoa_result} vqe={vqe_result} dwave={dwave_result} />}
                </>
            )}
        </div>
    );
};

export default QuantumInsightsPanel;
