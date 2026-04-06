import { useState, useEffect } from "react";
import { Layers } from "lucide-react";

import AssetSelector from "./components/AssetSelector";
import PortfolioAllocation from "./components/PortfolioAllocation";
import EfficientFrontierChart from "./components/EfficientFrontierChart";
import PortfolioBacktestChart from "./components/PortfolioBacktestChart";
import OptimizationComparison from "./components/OptimizationComparison";
import AIExplanationPanel from "./components/AIExplanationPanel";

import {
  fetchAssets,
  fetchMarketData,
  runClassicalOptimization,
  runQuantumOptimization,
  fetchEfficientFrontier,
  fetchBacktest,
  fetchExplanation
} from "./services/api";

function App() {

  const [assets, setAssets] = useState<{ symbol: string; name: string }[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<string[]>([
    "AAPL",
    "MSFT",
    "GOOGL",
    "NVDA"
  ]);

  const [loading, setLoading] = useState(false);

  const [marketData, setMarketData] = useState<any>(null);
  const [classicalRes, setClassicalRes] = useState<any>(null);
  const [quantumRes, setQuantumRes] = useState<any>(null);
  const [frontierData, setFrontierData] = useState<any>(null);
  const [backtestData, setBacktestData] = useState<any>(null);

  const [cExplain, setCExplain] = useState("");
  const [qExplain, setQExplain] = useState("");

  useEffect(() => {
    fetchAssets()
      .then((data) => setAssets(data?.assets || []))
      .catch(console.error);
  }, []);

  const runAll = async () => {

    if (selectedAssets.length < 2) {
      alert("Select at least 2 assets");
      return;
    }

    setLoading(true);

    try {

      const md = await fetchMarketData(selectedAssets);
      setMarketData(md);

      const cOpt = await runClassicalOptimization(
        md.expected_returns,
        md.cov_matrix
      );

      setClassicalRes(cOpt);

      const qOpt = await runQuantumOptimization(
        md.expected_returns,
        md.cov_matrix
      );

      setQuantumRes(qOpt);

      const cWeights = cOpt?.weights || {};
      const qWeights = qOpt?.weights || {};

      const cPoint = {
        risk: cOpt?.risk || 0,
        expected_return: cOpt?.expected_return || 0
      };

      const qPoint = {
        risk: qOpt?.risk || 0,
        expected_return: qOpt?.expected_return || 0
      };

      const ef = await fetchEfficientFrontier(
        md.expected_returns,
        md.cov_matrix,
        cPoint,
        qPoint
      );

      setFrontierData(ef);

      const bt = await fetchBacktest(md.price_data, cWeights, qWeights);
      setBacktestData(bt);

      const ce = await fetchExplanation(
        cWeights,
        cPoint.expected_return,
        cPoint.risk,
        "classical"
      );

      setCExplain(ce?.natural_language_explanation || "");

      const qe = await fetchExplanation(
        qWeights,
        qPoint.expected_return,
        qPoint.risk,
        "quantum"
      );

      setQExplain(qe?.natural_language_explanation || "");

    } catch (err) {
      console.error(err);
      alert("Optimization failed. Check backend logs.");
    } finally {
      setLoading(false);
    }
  };

  return (

    <div className="min-h-screen bg-darkbg text-white p-6 pb-20">

      <header className="flex items-center gap-4 mb-8">

        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.6)]">
          <Layers size={28} />
        </div>

        <div>
          <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
            Quantum Portfolio Optimizer
          </h1>
          <p className="text-gray-400">
            Classical vs QAOA Optimization Engine
          </p>
        </div>

      </header>

      <main className="flex flex-col gap-6 max-w-[1600px] mx-auto">

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          <div className="lg:col-span-2">
            <AssetSelector
              assets={assets}
              selectedAssets={selectedAssets}
              onChange={setSelectedAssets}
              disabled={loading}
            />
          </div>

          <div className="flex items-end">

            <button
              onClick={runAll}
              disabled={loading}
              className="w-full h-16 bg-gradient-to-r from-primary to-purple-600 text-xl font-bold rounded-xl"
            >

              {loading ? "Running..." : "Run Optimization"}

            </button>

          </div>

        </div>

        {classicalRes?.weights && quantumRes?.weights && (

          <>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              <PortfolioAllocation
                weights={classicalRes.weights}
                title="Classical Allocation"
              />

              <PortfolioAllocation
                weights={quantumRes.weights}
                title="Quantum Allocation"
              />

            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

              <OptimizationComparison
                classicalExpectedReturn={classicalRes.expected_return}
                quantumExpectedReturn={quantumRes.expected_return}
                classicalRisk={classicalRes.risk}
                quantumRisk={quantumRes.risk}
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
                  sharpeClassical={backtestData.sharpe_ratio.classical}
                  sharpeQuantum={backtestData.sharpe_ratio.quantum}
                />

              </div>

            )}

          </>

        )}

      </main>

    </div>

  );
}

export default App;