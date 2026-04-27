import { useState, useEffect } from "react";
import { Layers, Sliders, Sparkles, DollarSign, Clock } from "lucide-react";

import AssetSelector from "./components/AssetSelector";
import LiveChartPanel from "./components/LiveChartPanel";
import PortfolioAllocation from "./components/PortfolioAllocation";
import EfficientFrontierChart from "./components/EfficientFrontierChart";
import PortfolioBacktestChart from "./components/PortfolioBacktestChart";
import OptimizationComparison from "./components/OptimizationComparison";
import AIExplanationPanel from "./components/AIExplanationPanel";
import SmartAdvisorPanel from "./components/SmartAdvisorPanel";
import StockScoreCard from "./components/StockScoreCard";
import InvestmentBreakdown from "./components/InvestmentBreakdown";
import QuantumMethodSelector from "./components/QuantumMethodSelector";
import QuantumInsightsPanel from "./components/QuantumInsightsPanel";

import {
  fetchAssets,
  fetchMarketData,
  runClassicalOptimization,
  runQuantumOptimizationV2,
  fetchQuantumBackends,
  fetchEfficientFrontier,
  fetchBacktest,
  fetchExplanation,
  runSmartRecommendation,
} from "./services/api";
import type { QuantumMethod } from "./services/api";

type Mode = "manual" | "smart";

const HORIZON_OPTIONS = [
  { value: "6m", label: "6 Months", days: 180 },
  { value: "1y", label: "1 Year",   days: 365 },
  { value: "5y", label: "5 Years",  days: 1825 },
];

function horizonDates(horizon: string): { start: string; end: string } {
  const end = new Date();
  const days = HORIZON_OPTIONS.find(h => h.value === horizon)?.days ?? 365;
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    start: start.toISOString().slice(0, 10),
    end:   end.toISOString().slice(0, 10),
  };
}

function App() {
  const [mode, setMode] = useState<Mode>("manual");

  // ── Manual mode state ──────────────────────────────────────────────
  const [assets, setAssets] = useState<{ symbol: string; name: string; price?: number; change_pct?: number; sparkline?: number[] }[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<string[]>(["RELIANCE.NS", "TCS.NS", "INFY.NS"]);
  const [manualAmount, setManualAmount] = useState("10000");
  const [manualHorizon, setManualHorizon] = useState("1y");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [smartErrorMsg, setSmartErrorMsg] = useState<string | null>(null);
  const [classicalRes, setClassicalRes] = useState<any>(null);
  const [quantumRes, setQuantumRes]   = useState<any>(null);
  const [frontierData, setFrontierData] = useState<any>(null);
  const [backtestData, setBacktestData] = useState<any>(null);
  const [cExplain, setCExplain] = useState("");
  const [qExplain, setQExplain] = useState("");
  const [manualSnapshot, setManualSnapshot] = useState<{ amount: number; horizon: string } | null>(null);

  // ── Quantum algorithm selection ────────────────────────────────────
  const [selectedQuantumMethod, setSelectedQuantumMethod] = useState<QuantumMethod>("qaoa");
  const [quantumBackends, setQuantumBackends] = useState<any>(null);
  const [qaoaResult, setQaoaResult] = useState<any>(null);
  const [vqeResult, setVqeResult]   = useState<any>(null);
  const [dwaveResult, setDwaveResult] = useState<any>(null);

  // ── Smart Advisor state ────────────────────────────────────────────
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartResult, setSmartResult]   = useState<any>(null);

  useEffect(() => {
    const loadAssets = () => {
      fetchAssets()
        .then((data) => setAssets(data?.assets || []))
        .catch(console.error);
    };
    
    loadAssets();
    const interval = setInterval(loadAssets, 10000); // 10s polling

    fetchQuantumBackends()
      .then(setQuantumBackends)
      .catch(console.error);
      
    return () => clearInterval(interval);
  }, []);

  // ── Manual optimizer flow ──────────────────────────────────────────
  const runAll = async () => {
    setErrorMsg(null);
    if (selectedAssets.length < 2) {
      setErrorMsg("Select at least 2 assets");
      return;
    }
    const amount = parseFloat(manualAmount);
    if (isNaN(amount) || amount <= 0) {
      setErrorMsg("Enter a valid investment amount");
      return;
    }
    setLoading(true);
    try {
      const { start, end } = horizonDates(manualHorizon);
      const md = await fetchMarketData(selectedAssets, start, end);

      // Build returns_matrix (T×N) to pass for CVaR
      const tickers = selectedAssets;
      const returnsMatrix: number[][] = (() => {
        const cols = tickers.map(t => (md.returns_data?.[t] || []) as number[]);
        const len = Math.min(...cols.map(c => c.length));
        return Array.from({ length: len }, (_, i) => cols.map(c => c[i]));
      })();

      const cOpt = await runClassicalOptimization(md.expected_returns, md.cov_matrix, 1, returnsMatrix);
      setClassicalRes(cOpt);

      // Run all 3 quantum methods in parallel
      const [qaoa, vqe, dwave] = await Promise.allSettled([
        runQuantumOptimizationV2(tickers, md.expected_returns, md.cov_matrix, "qaoa"),
        runQuantumOptimizationV2(tickers, md.expected_returns, md.cov_matrix, "vqe"),
        runQuantumOptimizationV2(tickers, md.expected_returns, md.cov_matrix, "dwave"),
      ]);

      const qaoaRes = qaoa.status === "fulfilled" ? qaoa.value : null;
      const vqeRes  = vqe.status  === "fulfilled" ? vqe.value  : null;
      const dwaveRes = dwave.status === "fulfilled" ? dwave.value : null;

      setQaoaResult(qaoaRes);
      setVqeResult(vqeRes);
      setDwaveResult(dwaveRes);

      // The "active" quantum result used for comparison/backtest follows selectedQuantumMethod
      const methodResultMap: Record<QuantumMethod, any> = {
        qaoa: qaoaRes, vqe: vqeRes, dwave: dwaveRes,
      };
      const qOpt = methodResultMap[selectedQuantumMethod] ?? qaoaRes;
      setQuantumRes(qOpt);

      const cWeights = cOpt?.weights || {};
      const qWeights = qOpt?.weights || {};
      const cPoint = { risk: cOpt?.risk || 0, expected_return: cOpt?.expected_return || 0 };
      const qPoint = { risk: qOpt?.risk || 0, expected_return: qOpt?.expected_return || 0 };

      const ef = await fetchEfficientFrontier(md.expected_returns, md.cov_matrix, cPoint, qPoint);
      setFrontierData(ef);

      const bt = await fetchBacktest(md.price_data, cWeights, qWeights);
      setBacktestData(bt);

      const ce = await fetchExplanation(cWeights, cPoint.expected_return, cPoint.risk, "classical",
        cOpt?.sharpe_ratio, cOpt?.cvar_95);
      setCExplain(ce?.natural_language_explanation || "");

      const qe = await fetchExplanation(qWeights, qPoint.expected_return, qPoint.risk, "quantum",
        qOpt?.sharpe_ratio, qOpt?.cvar_95);
      setQExplain(qe?.natural_language_explanation || "");

      setManualSnapshot({ amount, horizon: manualHorizon });
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message?.includes("Failed to fetch")
        ? "Cannot reach backend. Make sure the server is running on port 8001."
        : `Optimization failed: ${err.message ?? "Check backend logs."}`);
    } finally {
      setLoading(false);
    }
  };

  // ── Smart Advisor flow ─────────────────────────────────────────────
  const runSmart = async (amount: number, riskLevel: string, timeHorizon: string) => {
    setSmartLoading(true);
    setSmartResult(null);
    setSmartErrorMsg(null);
    try {
      const result = await runSmartRecommendation(amount, riskLevel, timeHorizon);
      setSmartResult(result);
    } catch (err: any) {
      console.error(err);
      setSmartErrorMsg(err.message?.includes("Failed to fetch")
        ? "Cannot reach backend. Make sure the server is running on port 8001."
        : `Recommendation failed: ${err.message ?? "Check backend logs."}`);
    } finally {
      setSmartLoading(false);
    }
  };

  // ── Dollar allocations for manual results ──────────────────────────
  const manualClassicalDollars = manualSnapshot && classicalRes?.weights
    ? Object.fromEntries(Object.entries(classicalRes.weights).map(([t, w]) => [t, Math.round((w as number) * manualSnapshot.amount * 100) / 100]))
    : {};
  const manualQuantumDollars = manualSnapshot && quantumRes?.weights
    ? Object.fromEntries(Object.entries(quantumRes.weights).map(([t, w]) => [t, Math.round((w as number) * manualSnapshot.amount * 100) / 100]))
    : {};

  const years = HORIZON_OPTIONS.find(h => h.value === manualSnapshot?.horizon)?.days ?? 365;
  const yearsNum = years / 365;
  const manualClassicalProjected = manualSnapshot && classicalRes
    ? Math.round(manualSnapshot.amount * Math.pow(1 + (classicalRes.expected_return || 0), yearsNum) * 100) / 100
    : 0;
  const manualQuantumProjected = manualSnapshot && quantumRes
    ? Math.round(manualSnapshot.amount * Math.pow(1 + (quantumRes.expected_return || 0), yearsNum) * 100) / 100
    : 0;

  return (
    <div className="min-h-screen bg-darkbg text-white p-6 pb-20">

      {/* Header */}
      <header className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.6)]">
          <Layers size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
            Quantum Portfolio Optimizer
          </h1>
          <p className="text-gray-400">Classical vs QAOA Optimization Engine</p>
        </div>
      </header>

      {/* Mode tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setMode("manual")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all
            ${mode === "manual"
              ? "bg-primary/20 border-primary text-white shadow-[0_0_12px_rgba(99,102,241,0.4)]"
              : "bg-darkbg/50 border-gray-600 text-gray-400 hover:border-gray-400"}`}
        >
          <Sliders size={16} />
          Manual Optimizer
        </button>
        <button
          onClick={() => setMode("smart")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all
            ${mode === "smart"
              ? "bg-purple-500/20 border-purple-400 text-white shadow-[0_0_12px_rgba(168,85,247,0.4)]"
              : "bg-darkbg/50 border-gray-600 text-gray-400 hover:border-gray-400"}`}
        >
          <Sparkles size={16} />
          Smart Advisor
        </button>
      </div>

      <main className="flex flex-col gap-6 max-w-[1600px] mx-auto">

        {/* ── MANUAL MODE ──────────────────────────────────────────── */}
        {mode === "manual" && (
          <>
            <LiveChartPanel selectedAssets={selectedAssets} />

            {/* Asset selector */}
            <AssetSelector
              assets={assets}
              selectedAssets={selectedAssets}
              onChange={setSelectedAssets}
              disabled={loading}
            />

            {/* Amount + Horizon + Run button */}
            <div className="glass-card p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">

                {/* Amount */}
                <div>
                  <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                    <DollarSign size={14} />
                    Investment Amount
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">$</span>
                    <input
                      type="number"
                      min="100"
                      step="100"
                      value={manualAmount}
                      onChange={e => setManualAmount(e.target.value)}
                      disabled={loading}
                      className="w-full pl-8 pr-4 py-3 bg-darkbg/60 border border-gray-600 rounded-xl text-white
                                 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Time Horizon */}
                <div>
                  <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                    <Clock size={14} />
                    Time Horizon
                  </label>
                  <div className="flex gap-2">
                    {HORIZON_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setManualHorizon(opt.value)}
                        disabled={loading}
                        className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition-all duration-200
                          ${manualHorizon === opt.value
                            ? "bg-primary/20 border-primary text-white shadow-[0_0_12px_rgba(99,102,241,0.4)]"
                            : "bg-darkbg/50 border-gray-600 text-gray-400 hover:border-gray-400"}
                          ${loading ? "cursor-not-allowed" : "cursor-pointer"}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Run button */}
                <button
                  onClick={runAll}
                  disabled={loading}
                  className="h-14 bg-gradient-to-r from-primary to-purple-600 text-lg font-bold rounded-xl
                             disabled:opacity-50 disabled:cursor-not-allowed transition hover:opacity-90"
                >
                  {loading ? "Running..." : "Run Optimization"}
                </button>

              </div>
            </div>

            {/* Error banner for manual mode */}
            {errorMsg && (
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-500/15 border border-red-500 text-red-400 text-sm">
                <span>{errorMsg}</span>
                <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-white font-bold text-lg leading-none">&times;</button>
              </div>
            )}

            {/* Quantum Algorithm Selector — always visible in manual mode */}
            <QuantumMethodSelector
              selectedMethod={selectedQuantumMethod}
              onMethodChange={setSelectedQuantumMethod}
              backends={quantumBackends}
              isLoading={loading}
            />

            {classicalRes?.weights && quantumRes?.weights && manualSnapshot && (
              <>
                {/* Quantum Insights — circuit diagrams, measurements, noise analysis */}
                <QuantumInsightsPanel
                  qaoa_result={qaoaResult}
                  vqe_result={vqeResult}
                  dwave_result={dwaveResult}
                  isLoading={loading}
                />

                <InvestmentBreakdown
                  tickers={selectedAssets}
                  classicalDollars={manualClassicalDollars}
                  quantumDollars={manualQuantumDollars}
                  classicalReturn={classicalRes.expected_return}
                  quantumReturn={quantumRes.expected_return}
                  classicalProjected={manualClassicalProjected}
                  quantumProjected={manualQuantumProjected}
                  amount={manualSnapshot.amount}
                  timeHorizon={manualSnapshot.horizon}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <PortfolioAllocation weights={classicalRes.weights} title="Classical Allocation" />
                  <PortfolioAllocation weights={quantumRes.weights} title="Quantum Allocation" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <OptimizationComparison
                    classicalExpectedReturn={classicalRes.expected_return}
                    quantumExpectedReturn={quantumRes.expected_return}
                    classicalRisk={classicalRes.risk}
                    quantumRisk={quantumRes.risk}
                    classicalSharpe={classicalRes.sharpe_ratio}
                    quantumSharpe={quantumRes.sharpe_ratio}
                    classicalCvar={classicalRes.cvar_95}
                    quantumCvar={quantumRes.cvar_95}
                  />
                  <AIExplanationPanel
                    classicalExplanation={cExplain}
                    quantumExplanation={qExplain}
                    isLoading={loading}
                  />
                </div>

                {frontierData && (
                  <div className="w-full h-[500px] min-h-[500px]">
                    <EfficientFrontierChart
                      riskValues={frontierData.risk_values}
                      returnValues={frontierData.return_values}
                      classicalPoint={frontierData.classical_point}
                      quantumPoint={frontierData.quantum_point}
                    />
                  </div>
                )}

                {backtestData && (
                  <div className="w-full h-[500px] min-h-[500px]">
                    <PortfolioBacktestChart
                      dates={backtestData.dates}
                      classicalValues={backtestData.classical_portfolio_values}
                      quantumValues={backtestData.quantum_portfolio_values}
                      benchmarkValues={backtestData.benchmark_portfolio_values}
                      sharpeClassical={backtestData.sharpe_ratio.classical}
                      sharpeQuantum={backtestData.sharpe_ratio.quantum}
                      sharpeBenchmark={backtestData.sharpe_ratio.benchmark}
                      testPeriodDays={backtestData.test_period_days}
                      trainPeriodDays={backtestData.train_period_days}
                      transactionCostPct={backtestData.transaction_cost_pct}
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ── SMART ADVISOR MODE ───────────────────────────────────── */}
        {mode === "smart" && (
          <>
            <SmartAdvisorPanel onRun={runSmart} loading={smartLoading} />

            {smartErrorMsg && (
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-500/15 border border-red-500 text-red-400 text-sm">
                <span>{smartErrorMsg}</span>
                <button onClick={() => setSmartErrorMsg(null)} className="text-red-400 hover:text-white font-bold text-lg leading-none">&times;</button>
              </div>
            )}

            {smartResult && (
              <>
                <StockScoreCard
                  tickers={smartResult.tickers}
                  scores={smartResult.stock_scores}
                />

                <InvestmentBreakdown
                  tickers={smartResult.tickers}
                  classicalDollars={smartResult.classical.dollar_allocation}
                  quantumDollars={smartResult.quantum.dollar_allocation}
                  classicalReturn={smartResult.classical.expected_return}
                  quantumReturn={smartResult.quantum.expected_return}
                  classicalProjected={smartResult.classical.projected_value}
                  quantumProjected={smartResult.quantum.projected_value}
                  amount={smartResult.amount}
                  timeHorizon={smartResult.time_horizon}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <PortfolioAllocation weights={smartResult.classical.weights} title="Classical Allocation" />
                  <PortfolioAllocation weights={smartResult.quantum.weights} title="Quantum Allocation" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <OptimizationComparison
                    classicalExpectedReturn={smartResult.classical.expected_return}
                    quantumExpectedReturn={smartResult.quantum.expected_return}
                    classicalRisk={smartResult.classical.risk}
                    quantumRisk={smartResult.quantum.risk}
                    classicalSharpe={smartResult.classical.sharpe_ratio}
                    quantumSharpe={smartResult.quantum.sharpe_ratio}
                    classicalCvar={smartResult.classical.cvar_95}
                    quantumCvar={smartResult.quantum.cvar_95}
                  />
                  <AIExplanationPanel
                    classicalExplanation={smartResult.classical.explanation}
                    quantumExplanation={smartResult.quantum.explanation}
                    isLoading={smartLoading}
                  />
                </div>
              </>
            )}
          </>
        )}

      </main>
    </div>
  );
}

export default App;
