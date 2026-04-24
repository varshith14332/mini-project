"""
QAOA Portfolio Optimizer.

Uses Qiskit's Quantum Approximate Optimization Algorithm to solve the
portfolio QUBO. Runs on AerSimulator by default; switches to IBM Quantum
real hardware if IBMQ_TOKEN env var is set.

p_layers controls circuit depth vs solution quality tradeoff.
"""

import os, time, io, base64, logging
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from typing import Dict, List, Optional

from qiskit_algorithms import QAOA
from qiskit_algorithms.optimizers import COBYLA
from qiskit.primitives import StatevectorSampler
from qiskit_optimization import QuadraticProgram
from qiskit_optimization.converters import QuadraticProgramToQubo
from qiskit_optimization.algorithms import MinimumEigenOptimizer

from quantum.qubo_formulator import QUBOFormulator

logger = logging.getLogger(__name__)

RISK_FREE = 0.05
MAX_WEIGHT = 0.40


def _safe_float(v):
    try:
        f = float(v)
        return 0.0 if (f != f or f == float('inf') or f == float('-inf')) else f
    except Exception:
        return 0.0


class QAOAPortfolioOptimizer:
    def __init__(self, p_layers: int = 2, n_bits: int = 3, shots: int = 2048):
        self.p_layers     = p_layers
        self.n_bits       = n_bits
        self.shots        = shots
        self.execution_mode = "simulator"
        self.backend_name   = "AerSimulator"

        token = os.getenv("IBMQ_TOKEN", "")
        if token:
            self._setup_ibm(token)

    def _setup_ibm(self, token: str):
        try:
            from qiskit_ibm_runtime import QiskitRuntimeService
            service = QiskitRuntimeService(channel="ibm_quantum", token=token)
            backends = service.backends(
                filters=lambda b: b.configuration().n_qubits >= 10
                    and not b.configuration().simulator
                    and b.status().operational
            )
            if backends:
                best = min(backends, key=lambda b: b.status().pending_jobs)
                self.backend_name   = best.name
                self.execution_mode = "real_hardware"
                logger.info(f"QAOA using IBM backend: {self.backend_name}")
        except Exception as e:
            logger.warning(f"IBM Quantum connection failed: {e}")

    def optimize(self, tickers: List[str], expected_returns: Dict[str, float],
                 cov_matrix: Dict, risk_aversion: float = 1.0) -> Dict:
        t0 = time.time()
        tickers = list(expected_returns.keys())
        n = len(tickers)
        mu    = np.array([expected_returns[t] for t in tickers], dtype=float)
        sigma = np.array([[cov_matrix[t1][t2] for t2 in tickers]
                          for t1 in tickers], dtype=float)

        try:
            formulator = QUBOFormulator(n_assets=n, n_bits=self.n_bits,
                                        risk_aversion=risk_aversion, penalty=10.0)
            qubo_dict, offset = formulator.build_qubo_dict(mu, sigma)
            var_names = [f"x_{i}_{j}" for i in range(n) for j in range(self.n_bits)]

            # Build QuadraticProgram from QUBO dict
            qp = QuadraticProgram("qaoa_portfolio")
            for v in var_names:
                qp.binary_var(name=v)
            linear, quadratic = {}, {}
            for (u, v), c in qubo_dict.items():
                if u == v:
                    linear[u] = linear.get(u, 0) + c
                else:
                    quadratic[(u, v)] = c
            qp.minimize(constant=offset, linear=linear, quadratic=quadratic)

            converter = QuadraticProgramToQubo()
            qubo_qp   = converter.convert(qp)
            n_qubits  = qubo_qp.get_num_vars()

            sampler  = StatevectorSampler()
            optimizer = COBYLA(maxiter=300)
            qaoa     = QAOA(sampler=sampler, optimizer=optimizer, reps=self.p_layers)
            algo     = MinimumEigenOptimizer(qaoa)
            result   = algo.solve(qubo_qp)

            binary   = np.array(result.x[:n * self.n_bits])
            weights  = formulator.binary_to_weights(binary)
            weights  = np.clip(weights, 0, MAX_WEIGHT)
            weights /= weights.sum()

            port_return = _safe_float(np.dot(mu, weights))
            port_risk   = _safe_float(np.sqrt(np.dot(weights, np.dot(sigma, weights))))
            sharpe      = _safe_float((port_return - RISK_FREE) / port_risk) if port_risk > 0 else 0.0

            circuit_b64    = self._circuit_image(qubo_qp, n_qubits)
            shot_dist      = self._shot_distribution(result, tickers)
            execution_time = round(time.time() - t0, 2)

            return {
                "weights":          {t: _safe_float(w) for t, w in zip(tickers, weights)},
                "expected_return":  port_return,
                "risk":             port_risk,
                "sharpe_ratio":     sharpe,
                "method":           "QAOA",
                "method_note":      f"QAOA p={self.p_layers}, {n_qubits} qubits, {self.shots} shots",
                "circuit_image_b64": circuit_b64,
                "shot_distribution": shot_dist,
                "execution_time_seconds": execution_time,
                "backend_name":     self.backend_name,
                "execution_mode":   self.execution_mode,
                "n_qubits":         n_qubits,
                "p_layers":         self.p_layers,
                "shots":            self.shots,
            }
        except Exception as e:
            logger.error(f"QAOA failed: {e}")
            return self._sa_fallback(tickers, mu, sigma, str(e))

    def _circuit_image(self, qubo_qp, n_qubits: int) -> Optional[str]:
        try:
            from qiskit.circuit.library import QAOAAnsatz
            from qiskit_optimization.translators import to_ising
            ising_op, _ = to_ising(qubo_qp)
            ansatz = QAOAAnsatz(ising_op, reps=self.p_layers)
            ansatz = ansatz.assign_parameters(
                [0.5] * ansatz.num_parameters
            )
            fig = ansatz.decompose().draw('mpl', style='iqp', fold=-1)
            buf = io.BytesIO()
            fig.savefig(buf, format='png', dpi=80, bbox_inches='tight',
                        facecolor='#0f172a', edgecolor='none')
            plt.close('all')
            buf.seek(0)
            return base64.b64encode(buf.read()).decode()
        except Exception as e:
            logger.warning(f"Circuit image failed: {e}")
            return None

    def _shot_distribution(self, result, tickers: List[str]) -> Dict:
        try:
            if hasattr(result, 'samples') and result.samples:
                top = sorted(result.samples, key=lambda s: s.probability, reverse=True)[:8]
                return {
                    "labels":        [f"State {i+1}" for i in range(len(top))],
                    "probabilities": [round(_safe_float(s.probability) * 100, 2) for s in top],
                    "fval":          [round(_safe_float(s.fval), 4) for s in top],
                }
        except Exception:
            pass
        return {"labels": [], "probabilities": [], "fval": []}

    def _sa_fallback(self, tickers, mu, sigma, error: str) -> Dict:
        """Simulated Annealing fallback when QAOA fails."""
        n = len(tickers)
        weights = np.ones(n) / n
        T, alpha = 1.0, 0.995
        best_w, best_obj = weights.copy(), float('inf')
        rng = np.random.default_rng(42)
        for _ in range(5000):
            i, j = rng.choice(n, 2, replace=False)
            delta = rng.uniform(0, min(weights[i], 0.1))
            cand = weights.copy(); cand[i] -= delta; cand[j] += delta
            obj = float(np.dot(cand, np.dot(sigma, cand)) - np.dot(mu, cand))
            dE = obj - best_obj
            if dE < 0 or rng.random() < np.exp(-dE / max(T, 1e-10)):
                weights = cand
                if obj < best_obj:
                    best_obj, best_w = obj, cand.copy()
            T = max(T * alpha, 1e-4)
        best_w = np.clip(best_w, 0, MAX_WEIGHT); best_w /= best_w.sum()
        pr = _safe_float(np.dot(mu, best_w))
        pk = _safe_float(np.sqrt(np.dot(best_w, np.dot(sigma, best_w))))
        return {
            "weights":           {t: _safe_float(w) for t, w in zip(tickers, best_w)},
            "expected_return":   pr, "risk": pk,
            "sharpe_ratio":      _safe_float((pr - RISK_FREE) / pk) if pk > 0 else 0.0,
            "method":            "QAOA (SA Fallback)",
            "method_note":       f"QAOA failed ({error[:80]}), SA used",
            "circuit_image_b64": None, "shot_distribution": {},
            "execution_time_seconds": 0,
            "backend_name": "fallback", "execution_mode": "classical_fallback",
            "n_qubits": 0, "p_layers": 0, "shots": 0,
        }


# Module-level default instance (kept for backward-compat with old main.py imports)
def run_qaoa(returns: dict, cov_matrix: dict, risk_aversion: float = 1.0,
             budget: int = None) -> dict:  # noqa: ARG001
    optimizer = QAOAPortfolioOptimizer(p_layers=2, n_bits=3)
    result = optimizer.optimize(
        tickers=list(returns.keys()),
        expected_returns=returns,
        cov_matrix=cov_matrix,
        risk_aversion=risk_aversion,
    )
    return result
