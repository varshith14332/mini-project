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
type OptimizationMode = "fast" | "balanced" | "advanced";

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
  const [optimizationMode, setOptimizationMode] = useState<OptimizationMode>("balanced");

  // ── Manual mode state ──────────────────────────────────────────────
  const [assets, setAssets] = useState<{ symbol: string; name: string; price?: number; change_pct?: number; sparkline?: number[] }[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<string[]>(["RELIANCE.NS", "TCS.NS", "INFY.NS"]);
  const [manualAmount, setManualAmount] = useState("10000");
  const [manualHorizon, setManualHorizon] = useState("1y");
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("");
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
    console.log("🚀 Starting optimization...");
    
    if (selectedAssets.length < 2) {
      alert("Select at least 2 assets");
      return;
    }
    const amount = parseFloat(manualAmount);
    if (isNaN(amount) || amount <= 0) {
      alert("Enter a valid investment amount");
      return;
    }
    
    setLoading(true);
    setLoadingStatus("Fetching market data...");
    try {
      const { start, end } = horizonDates(manualHorizon);
      console.log("📊 Fetching market data...");
      const md = await fetchMarketData(selectedAssets, start, end);
      console.log("✅ Market data received");

      // Build returns_matrix (T×N) to pass for CVaR
      const tickers = selectedAssets;
      const returnsMatrix: number[][] = (() => {
        const cols = tickers.map(t => (md.returns_data?.[t] || []) as number[]);
        const len = Math.min(...cols.map(c => c.length));
        return Array.from({ length: len }, (_, i) => cols.map(c => c[i]));
      })();

      setLoadingStatus("Running classical optimization...");
      console.log("🔄 Running classical optimization...");
      const cOpt = await runClassicalOptimization(md.expected_returns, md.cov_matrix, 1, returnsMatrix);
      setClassicalRes(cOpt);
      console.log("✅ Classical complete");

      // Determine quantum method based on optimization mode
      let qOpt: any;
      
      if (optimizationMode === "fast") {
        // Fast mode: Skip quantum, use classical for both
        qOpt = cOpt;
        setQuantumRes(cOpt);
        setQaoaResult(null);
        setVqeResult(null);
        setDwaveResult(null);
        console.log("⚡ Fast mode: Using classical result for quantum comparison");
      } else if (optimizationMode === "balanced") {
        // Balanced mode: Use quantum-inspired (fast but accurate)
        const quantumMethod = "quantum_inspired";
        const quantumLabel = "Quantum-Inspired";
        setLoadingStatus(`Running ${quantumLabel} optimization...`);
        console.log(`🔮 Running ${quantumLabel} optimization...`);
        qOpt = await runQuantumOptimizationV2(tickers, md.expected_returns, md.cov_matrix, quantumMethod as any);
        console.log("✅ Quantum-inspired complete");
        
        setQuantumRes(qOpt);
        setQaoaResult(null);
        setVqeResult(null);
        setDwaveResult(null);
      } else {
        // Advanced mode: Use selected full quantum algorithm
        const quantumMethod = selectedQuantumMethod;
        const quantumLabel = selectedQuantumMethod.toUpperCase();
        setLoadingStatus(`Running ${quantumLabel} quantum optimization...`);
        console.log(`🔮 Running ${quantumLabel} optimization...`);
        qOpt = await runQuantumOptimizationV2(tickers, md.expected_returns, md.cov_matrix, selectedQuantumMethod);
        console.log("✅ Quantum complete");

        // Set the result for the selected method
        if (selectedQuantumMethod === "qaoa") {
          setQaoaResult(qOpt);
          setVqeResult(null);
          setDwaveResult(null);
        } else if (selectedQuantumMethod === "vqe") {
          setQaoaResult(null);
          setVqeResult(qOpt);
          setDwaveResult(null);
        } else {
          setQaoaResult(null);
          setVqeResult(null);
          setDwaveResult(qOpt);
        }
        
        setQuantumRes(qOpt);
      }

      const cWeights = cOpt?.weights || {};
      const qWeights = qOpt?.weights || {};
      const cPoint = { risk: cOpt?.risk || 0, expected_return: cOpt?.expected_return || 0 };
      const qPoint = { risk: qOpt?.risk || 0, expected_return: qOpt?.expected_return || 0 };

      setLoadingStatus("Generating charts and analysis...");
      console.log("📈 Generating efficient frontier and backtest in parallel...");
      
      // Run frontier and backtest in parallel for speed
      const [ef, bt] = await Promise.all([
        fetchEfficientFrontier(md.expected_returns, md.cov_matrix, cPoint, qPoint),
        fetchBacktest(md.price_data, cWeights, qWeights)
      ]);
      
      setFrontierData(ef);
      setBacktestData(bt);

      setManualSnapshot({ amount, horizon: manualHorizon });

      // Run explanations in background (non-blocking)
      setLoadingStatus("Generating AI explanations...");
      console.log("💬 Generating explanations...");
      Promise.all([
        fetchExplanation(cWeights, cPoint.expected_return, cPoint.risk, "classical",
          cOpt?.sharpe_ratio, cOpt?.cvar_95),
        fetchExplanation(qWeights, qPoint.expected_return, qPoint.risk, "quantum",
          qOpt?.sharpe_ratio, qOpt?.cvar_95)
      ]).then(([ce, qe]) => {
        setCExplain(ce?.natural_language_explanation || "");
        setQExplain(qe?.natural_language_explanation || "");
      }).catch(err => console.error("Explanation error:", err));

      console.log("✅ Optimization complete!");
    } catch (err) {
      console.error("❌ Error:", err);
      alert("Optimization failed. Check backend logs.");
    } finally {
      setLoading(false);
      setLoadingStatus("");
    }
  };

  // ── Smart Advisor flow ─────────────────────────────────────────────
  const runSmart = async (amount: number, riskLevel: string, timeHorizon: string) => {
    setSmartLoading(true);
    setSmartResult(null);
    try {
      const result = await runSmartRecommendation(amount, riskLevel, timeHorizon);
      setSmartResult(result);
    } catch (err: any) {
      console.error(err);
      alert(`Smart recommendation failed: ${err.message ?? "Check backend logs."}`);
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
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">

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

                {/* Optimization Mode */}
                <div>
                  <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                    <Sliders size={14} />
                    Speed Mode
                  </label>
                  <select
                    value={optimizationMode}
                    onChange={e => setOptimizationMode(e.target.value as OptimizationMode)}
                    disabled={loading}
                    className="w-full px-4 py-3 bg-darkbg/60 border border-gray-600 rounded-xl text-white
                               focus:outline-none focus:border-primary transition disabled:opacity-50"
                  >
                    <option value="fast">⚡ Fast (~1s)</option>
                    <option value="balanced">🔥 Balanced (~5s)</option>
                    <option value="advanced">🚀 Advanced (~20s)</option>
                  </select>
                </div>

                {/* Run button */}
                <button
                  onClick={runAll}
                  disabled={loading}
                  className="h-14 bg-gradient-to-r from-primary to-purple-600 text-lg font-bold rounded-xl
                             disabled:opacity-50 disabled:cursor-not-allowed transition hover:opacity-90"
                >
                  {loading ? (
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-base">Running...</span>
                      {loadingStatus && <span className="text-xs font-normal opacity-80">{loadingStatus}</span>}
                    </div>
                  ) : "Run Optimization"}
                </button>

              </div>
            </div>

            {/* Quantum Algorithm Selector — only visible in advanced mode */}
            {optimizationMode === "advanced" && (
              <QuantumMethodSelector
                selectedMethod={selectedQuantumMethod}
                onMethodChange={setSelectedQuantumMethod}
                backends={quantumBackends}
                isLoading={loading}
              />
            )}

            {/* Mode explanation */}
            <div className="glass-card p-4">
              <div className="text-sm text-gray-400">
                {optimizationMode === "fast" && (
                  <p>⚡ <strong className="text-white">Fast Mode:</strong> Uses classical Markowitz optimization for instant results. Best for quick analysis.</p>
                )}
                {optimizationMode === "balanced" && (
                  <p>🔥 <strong className="text-white">Balanced Mode:</strong> Uses quantum-inspired algorithms (Simulated Annealing) that mimic quantum behavior. Great balance of speed and quantum principles.</p>
                )}
                {optimizationMode === "advanced" && (
                  <p>🚀 <strong className="text-white">Advanced Mode:</strong> Full quantum circuit simulation (QAOA/VQE/D-Wave). Research-grade accuracy with detailed quantum insights. Takes longer but provides complete quantum analysis.</p>
                )}
              </div>
            </div>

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
