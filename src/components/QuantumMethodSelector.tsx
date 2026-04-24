import React from "react";
import { Cpu, Zap, Atom } from "lucide-react";
import type { QuantumMethod } from "../services/api";

interface BackendInfo {
    backend: string;
    mode: string;
    p_layers?: number;
    n_bits?: number;
    ansatz?: string;
    n_reps?: number;
    num_reads?: number;
}

interface Props {
    selectedMethod: QuantumMethod;
    onMethodChange: (m: QuantumMethod) => void;
    backends: { qaoa: BackendInfo; vqe: BackendInfo; dwave: BackendInfo } | null;
    isLoading: boolean;
}

const METHODS: {
    id: QuantumMethod;
    label: string;
    tagline: string;
    description: string;
    icon: React.ReactNode;
    color: string;
    activeBg: string;
    activeBorder: string;
    activeGlow: string;
}[] = [
    {
        id: "qaoa",
        label: "QAOA",
        tagline: "Quantum Approximate Optimization",
        description:
            "Gate-based algorithm encoding the QUBO as a parameterized quantum circuit. " +
            "p layers alternate cost and mixer Hamiltonians. Most cited in quantum finance literature.",
        icon: <Atom size={22} />,
        color: "text-cyan-400",
        activeBg: "bg-cyan-500/15",
        activeBorder: "border-cyan-400",
        activeGlow: "shadow-[0_0_18px_rgba(34,211,238,0.35)]",
    },
    {
        id: "vqe",
        label: "VQE",
        tagline: "Variational Quantum Eigensolver",
        description:
            "Finds the ground state of the portfolio Hamiltonian using a hardware-efficient " +
            "EfficientSU2 ansatz. Shallower circuits → better noise tolerance on real hardware.",
        icon: <Zap size={22} />,
        color: "text-purple-400",
        activeBg: "bg-purple-500/15",
        activeBorder: "border-purple-400",
        activeGlow: "shadow-[0_0_18px_rgba(168,85,247,0.35)]",
    },
    {
        id: "dwave",
        label: "D-Wave",
        tagline: "Quantum Annealing",
        description:
            "Physically anneals through the QUBO energy landscape using quantum tunneling. " +
            "Most mature quantum optimization hardware. Set DWAVE_TOKEN for real QPU access.",
        icon: <Cpu size={22} />,
        color: "text-amber-400",
        activeBg: "bg-amber-500/15",
        activeBorder: "border-amber-400",
        activeGlow: "shadow-[0_0_18px_rgba(251,191,36,0.35)]",
    },
];

function ModeBadge({ mode }: { mode: string }) {
    const isReal = mode === "real_hardware" || mode === "dwave_qpu";
    return (
        <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                isReal
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                    : "bg-gray-500/20 border-gray-500 text-gray-400"
            }`}
        >
            {isReal ? "Real QPU" : "Simulator"}
        </span>
    );
}

function ParamPills({ id, info }: { id: QuantumMethod; info: BackendInfo }) {
    const pills: string[] = [];
    if (id === "qaoa" && info.p_layers != null) pills.push(`p = ${info.p_layers}`);
    if (id === "qaoa" && info.n_bits   != null) pills.push(`${info.n_bits} bits/stock`);
    if (id === "vqe"  && info.ansatz)            pills.push(info.ansatz);
    if (id === "vqe"  && info.n_reps  != null)  pills.push(`reps = ${info.n_reps}`);
    if (id === "dwave" && info.num_reads != null) pills.push(`${info.num_reads} reads`);
    if (id === "dwave" && info.n_bits  != null)  pills.push(`${info.n_bits} bits/stock`);
    return (
        <div className="flex flex-wrap gap-1 mt-2">
            {pills.map(p => (
                <span key={p}
                    className="text-[10px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-gray-400">
                    {p}
                </span>
            ))}
        </div>
    );
}

const QuantumMethodSelector: React.FC<Props> = ({
    selectedMethod, onMethodChange, backends, isLoading,
}) => {
    return (
        <div className="glass-card p-6">
            <h3 className="text-xl font-semibold text-secondary mb-1">Quantum Algorithm</h3>
            <p className="text-xs text-gray-400 mb-4">
                All methods solve the same QUBO formulation — only the quantum solver changes.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {METHODS.map(m => {
                    const active = selectedMethod === m.id;
                    const info   = backends?.[m.id] ?? null;
                    return (
                        <button
                            key={m.id}
                            onClick={() => !isLoading && onMethodChange(m.id)}
                            disabled={isLoading}
                            className={`text-left p-4 rounded-xl border transition-all duration-200
                                ${active
                                    ? `${m.activeBg} ${m.activeBorder} ${m.activeGlow}`
                                    : "bg-darkbg/50 border-gray-700 hover:border-gray-500"}
                                ${isLoading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                        >
                            <div className={`flex items-center gap-2 mb-2 ${m.color}`}>
                                {m.icon}
                                <span className="font-bold text-base text-white">{m.label}</span>
                                {info && <ModeBadge mode={info.mode} />}
                            </div>
                            <p className={`text-xs font-semibold mb-1 ${m.color}`}>{m.tagline}</p>
                            <p className="text-xs text-gray-400 leading-relaxed">{m.description}</p>
                            {info && <ParamPills id={m.id} info={info} />}
                            {info && (
                                <p className="text-[10px] text-gray-500 mt-2 truncate"
                                   title={info.backend}>
                                    Backend: {info.backend}
                                </p>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default QuantumMethodSelector;
