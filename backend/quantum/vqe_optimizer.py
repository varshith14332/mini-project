"""
VQE Portfolio Optimizer.

Uses Variational Quantum Eigensolver with EfficientSU2 (hardware-efficient)
or TwoLocal ansatz to find the ground state of the portfolio QUBO Hamiltonian.

VQE advantages over QAOA:
  - Shallower circuits → less decoherence on NISQ hardware
  - Hardware-efficient ansatz designed for real device connectivity
  - SPSA optimizer handles noisy gradient estimates well
"""

import time, io, base64, logging
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from typing import Dict, List, Optional

from qiskit_algorithms import VQE
from qiskit_algorithms.optimizers import SPSA
from qiskit.circuit.library import EfficientSU2, TwoLocal
from qiskit.primitives import StatevectorEstimator
from qiskit_optimization import QuadraticProgram
from qiskit_optimization.converters import QuadraticProgramToQubo
from qiskit_optimization.algorithms import MinimumEigenOptimizer

from quantum.qubo_formulator import QUBOFormulator

logger = logging.getLogger(__name__)

RISK_FREE  = 0.05
MAX_WEIGHT = 0.40


def _safe(v):
    try:
        f = float(v)
        return 0.0 if (f != f or abs(f) == float('inf')) else f
    except Exception:
        return 0.0


class VQEPortfolioOptimizer:
    def __init__(self, n_reps: int = 2, n_bits: int = 3,
                 ansatz_type: str = "efficient_su2"):
        self.n_reps      = n_reps
        self.n_bits      = n_bits
        self.ansatz_type = ansatz_type
        self.backend_name   = "AerSimulator (VQE)"
        self.execution_mode = "simulator"

    def optimize(self, tickers: List[str], expected_returns: Dict[str, float],
                 cov_matrix: Dict, risk_aversion: float = 1.0) -> Dict:
        t0 = time.time()
        tickers = list(expected_returns.keys())
        n  = len(tickers)
        mu = np.array([expected_returns[t] for t in tickers], dtype=float)
        sigma = np.array([[cov_matrix[t1][t2] for t2 in tickers]
                          for t1 in tickers], dtype=float)

        try:
            formulator = QUBOFormulator(n_assets=n, n_bits=self.n_bits,
                                        risk_aversion=risk_aversion, penalty=10.0)
            qubo_dict, offset = formulator.build_qubo_dict(mu, sigma)
            var_names = [f"x_{i}_{j}" for i in range(n) for j in range(self.n_bits)]

            qp = QuadraticProgram("vqe_portfolio")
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
            qubo_qp  = converter.convert(qp)
            n_qubits = qubo_qp.get_num_vars()

            # Choose ansatz
            if self.ansatz_type == "efficient_su2":
                ansatz = EfficientSU2(n_qubits, reps=self.n_reps,
                                      entanglement='linear')
            else:
                ansatz = TwoLocal(n_qubits, ['ry', 'rz'], 'cx',
                                  reps=self.n_reps)

            estimator = StatevectorEstimator()
            opt       = SPSA(maxiter=300)
            vqe       = VQE(estimator=estimator, ansatz=ansatz, optimizer=opt)
            algo      = MinimumEigenOptimizer(vqe)
            result    = algo.solve(qubo_qp)

            binary  = np.array(result.x[:n * self.n_bits])
            weights = formulator.binary_to_weights(binary)
            weights = np.clip(weights, 0, MAX_WEIGHT)
            weights /= weights.sum()

            pr = _safe(np.dot(mu, weights))
            pk = _safe(np.sqrt(np.dot(weights, np.dot(sigma, weights))))
            sr = _safe((pr - RISK_FREE) / pk) if pk > 0 else 0.0

            circuit_b64 = self._circuit_image(ansatz)
            exec_time   = round(time.time() - t0, 2)

            return {
                "weights":          {t: _safe(w) for t, w in zip(tickers, weights)},
                "expected_return":  pr,
                "risk":             pk,
                "sharpe_ratio":     sr,
                "method":           "VQE",
                "method_note":      (f"VQE {self.ansatz_type} ansatz, "
                                     f"{self.n_reps} reps, {n_qubits} qubits"),
                "circuit_image_b64": circuit_b64,
                "execution_time_seconds": exec_time,
                "backend_name":     self.backend_name,
                "execution_mode":   self.execution_mode,
                "n_qubits":         n_qubits,
                "n_reps":           self.n_reps,
                "ansatz_type":      self.ansatz_type,
            }

        except Exception as e:
            logger.error(f"VQE failed: {e}")
            return self._equal_weight_fallback(tickers, mu, sigma, str(e))

    def _circuit_image(self, ansatz) -> Optional[str]:
        try:
            fig = ansatz.decompose().draw('mpl', style='iqp', fold=-1)
            buf = io.BytesIO()
            fig.savefig(buf, format='png', dpi=80, bbox_inches='tight',
                        facecolor='#0f172a', edgecolor='none')
            plt.close('all')
            buf.seek(0)
            return base64.b64encode(buf.read()).decode()
        except Exception as e:
            logger.warning(f"VQE circuit image failed: {e}")
            return None

    def _equal_weight_fallback(self, tickers, mu, sigma, error: str) -> Dict:
        n = len(tickers)
        w = np.ones(n) / n
        pr = _safe(np.dot(mu, w))
        pk = _safe(np.sqrt(np.dot(w, np.dot(sigma, w))))
        return {
            "weights":           {t: _safe(x) for t, x in zip(tickers, w)},
            "expected_return":   pr, "risk": pk,
            "sharpe_ratio":      _safe((pr - RISK_FREE) / pk) if pk > 0 else 0.0,
            "method":            "VQE (Fallback)",
            "method_note":       f"VQE failed ({error[:80]}), equal weights used",
            "circuit_image_b64": None,
            "execution_time_seconds": 0,
            "backend_name": "fallback", "execution_mode": "classical_fallback",
            "n_qubits": 0, "n_reps": 0, "ansatz_type": self.ansatz_type,
        }
