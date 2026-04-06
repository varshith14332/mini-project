import numpy as np
from qiskit_algorithms import QAOA
from qiskit.primitives import StatevectorSampler as Sampler
from qiskit_optimization.algorithms import MinimumEigenOptimizer
from qiskit_optimization import QuadraticProgram
import logging

logger = logging.getLogger(__name__)

def run_qaoa(returns: dict, cov_matrix: dict, risk_aversion: float = 1.0, budget: int = None):
    """
    Runs QAOA to find optimal portfolio allocation.
    We format this as a binary optimization problem (select asset or not).
    """
    tickers = list(returns.keys())
    n = len(tickers)
    
    if budget is None:
        budget = max(1, n // 2)

    mu = np.array([returns[t] for t in tickers])
    
    cov = np.zeros((n, n))
    for i, t1 in enumerate(tickers):
        for j, t2 in enumerate(tickers):
            cov[i, j] = cov_matrix[t1][t2]
            
    # Formulate Quadratic Program
    qp = QuadraticProgram("PortfolioOptimization")
    for t in tickers:
        qp.binary_var(t)
        
    # Objective: Minimize risk_aversion * x^T * Cov * x - mu^T * x
    linear = {tickers[i]: -mu[i] for i in range(n)}
    quadratic = {}
    for i in range(n):
        for j in range(n):
            if i == j:
                quadratic[(tickers[i], tickers[j])] = risk_aversion * cov[i, j]
            else:
                quadratic[(tickers[i], tickers[j])] = risk_aversion * cov[i, j]
                
    qp.minimize(linear=linear, quadratic=quadratic)
    
    # Constraint: sum(x) == budget
    linear_constraint = {t: 1 for t in tickers}
    qp.linear_constraint(linear=linear_constraint, sense="==", rhs=budget, name="budget")
    
    # Run QAOA
    from qiskit_algorithms.optimizers import COBYLA
    sampler = Sampler()
    qaoa = QAOA(sampler=sampler, optimizer=COBYLA(), reps=1)  # reps=1 for speed in simulator
    optimizer = MinimumEigenOptimizer(qaoa)
    
    try:
        result = optimizer.solve(qp)
        
        # Parse result
        selected_assets = result.x
        
        # Convert binary selection into equally weighted allocation for simplicity in visualization
        # In a real scenario, this would be a mixed-integer problem or we'd optimize continuous weights
        # after discrete selection.
        weight = 1.0 / budget
        weights = {}
        for i, t in enumerate(tickers):
            weights[t] = float(selected_assets[i]) * weight
            
        return {
            "selected_assets": [tickers[i] for i in range(n) if selected_assets[i] > 0.5],
            "bitstring": "".join([str(int(b)) for b in selected_assets]),
            "weights": weights,
            "raw_result": str(result)
        }
    except Exception as e:
        logger.error(f"QAOA failed: {str(e)}")
        # Fallback due to potential simulator issues or timeout
        # Return naive equally weighted top 'budget' momentum stocks
        top_indices = np.argsort(-mu)[:budget]
        weights = {t: 0.0 for t in tickers}
        for i in top_indices:
            weights[tickers[i]] = 1.0 / budget
        return {
            "selected_assets": [tickers[i] for i in top_indices],
            "bitstring": "".join(["1" if i in top_indices else "0" for i in range(n)]),
            "weights": weights,
            "error": "QAOA Sim failed, provided fallback result"
        }
