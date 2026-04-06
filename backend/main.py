from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any

from services.market_data import fetch_market_data
from classical.markowitz import optimize_portfolio
from quantum.qaoa_optimizer import run_qaoa
from services.efficient_frontier import generate_efficient_frontier
from services.backtesting import simulate_portfolio
from services.ai_explainer import generate_portfolio_explanation

app = FastAPI(title="Quantum Portfolio Optimization API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class MarketDataRequest(BaseModel):
    tickers: List[str]
    start_date: str = "2023-01-01"
    end_date: str = "2024-01-01"

class PortfolioRequest(BaseModel):
    returns: Dict[str, float]
    cov_matrix: Dict[str, Dict[str, float]]
    risk_aversion: float = 1.0

class BacktestRequest(BaseModel):
    price_data: Dict[str, List[float]]
    classical_weights: Dict[str, float]
    quantum_weights: Dict[str, float]

class ExplainRequest(BaseModel):
    weights: Dict[str, float]
    expected_return: float
    risk: float
    method: str = "classical"
    
class EfficientFrontierRequest(BaseModel):
    returns: Dict[str, float]
    cov_matrix: Dict[str, Dict[str, float]]
    classical_point: Dict[str, float]
    quantum_point: Dict[str, float]

@app.get("/api/assets")
async def get_assets():
    return {
        "assets": [
            {"symbol": "AAPL", "name": "Apple Inc."},
            {"symbol": "MSFT", "name": "Microsoft Corp."},
            {"symbol": "GOOGL", "name": "Alphabet Inc."},
            {"symbol": "AMZN", "name": "Amazon.com Inc."},
            {"symbol": "TSLA", "name": "Tesla Inc."},
            {"symbol": "NVDA", "name": "NVIDIA Corp."},
            {"symbol": "META", "name": "Meta Platforms Inc."}
        ]
    }

@app.post("/api/market-data")
async def get_market_data(req: MarketDataRequest):
    try:
        data = fetch_market_data(req.tickers, req.start_date, req.end_date)
        return data
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/classical-optimize")
async def classical_optimize(req: PortfolioRequest):
    try:
        res = optimize_portfolio(req.returns, req.cov_matrix, req.risk_aversion)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/quantum-optimize")
async def quantum_optimize(req: PortfolioRequest):
    try:
        res = run_qaoa(req.returns, req.cov_matrix, req.risk_aversion)
        # Assuming run_qaoa returns weights, compute expected return and risk
        # Wait, run_qaoa just returns weights. Let's compute return and risk here
        from classical.markowitz import portfolio_return, portfolio_risk
        import numpy as np
        
        tickers = list(req.returns.keys())
        n = len(tickers)
        mu = np.array([req.returns[t] for t in tickers])
        cov = np.zeros((n, n))
        for i, t1 in enumerate(tickers):
            for j, t2 in enumerate(tickers):
                cov[i, j] = req.cov_matrix[t1][t2]
                
        weights_arr = np.array([res["weights"][t] for t in tickers])
        opt_return = portfolio_return(weights_arr, mu)
        opt_risk = portfolio_risk(weights_arr, cov)
        
        res["expected_return"] = opt_return
        res["risk"] = opt_risk
        
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/efficient-frontier")
async def efficient_frontier(req: EfficientFrontierRequest):
    try:
        frontier = generate_efficient_frontier(req.returns, req.cov_matrix)
        frontier["classical_point"] = req.classical_point
        frontier["quantum_point"] = req.quantum_point
        return frontier
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/backtest")
async def backtest(req: BacktestRequest):
    try:
        c_res = simulate_portfolio(req.price_data, req.classical_weights)
        q_res = simulate_portfolio(req.price_data, req.quantum_weights)
        
        return {
            "dates": c_res["dates"],
            "classical_portfolio_values": c_res["portfolio_values"],
            "quantum_portfolio_values": q_res["portfolio_values"],
            "sharpe_ratio": {
                "classical": c_res["sharpe_ratio"],
                "quantum": q_res["sharpe_ratio"]
            },
            "drawdown": {
                "classical": c_res["max_drawdown"],
                "quantum": q_res["max_drawdown"]
            }
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/explain")
async def explain(req: ExplainRequest):
    try:
        explanation = generate_portfolio_explanation(
            req.weights, req.expected_return, req.risk, req.method
        )
        return {"natural_language_explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
