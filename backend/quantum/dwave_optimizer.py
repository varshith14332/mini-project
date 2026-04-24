"""
D-Wave Quantum Annealing Portfolio Optimizer.

Uses D-Wave's quantum annealer (or dimod SimulatedAnnealingSampler) to solve
the portfolio QUBO. Quantum annealing exploits quantum tunneling through the
energy landscape — physically different from gate-based QAOA/VQE.

Modes:
  1. Real QPU  — set DWAVE_TOKEN env var (D-Wave Leap free tier: 1 min/month)
  2. SimulatedAnnealingSampler — classical QUBO solver, same formulation

The QUBO formulation is identical in both cases — only the sampler changes.
"""

import os, time, logging
import numpy as np
from typing import Dict, List

import dimod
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


class DWavePortfolioOptimizer:
    def __init__(self, n_bits: int = 3, num_reads: int = 1000):
        self.n_bits      = n_bits
        self.num_reads   = num_reads
        self.execution_mode = "simulated_annealing"
        self.backend_name   = "D-Wave SimulatedAnnealingSampler"
        self.qpu_access_time_us = None
        self.sampler = None
        self._init_sampler()

    def _init_sampler(self):
        token = os.getenv("DWAVE_TOKEN", "")
        if token:
            try:
                from dwave.system import DWaveSampler, EmbeddingComposite
                qpu = DWaveSampler(token=token)
                self.sampler = EmbeddingComposite(qpu)
                self.execution_mode = "dwave_qpu"
                self.backend_name   = f"D-Wave {qpu.properties.get('chip_id', 'QPU')}"
                logger.info(f"D-Wave QPU connected: {self.backend_name}")
                return
            except Exception as e:
                logger.warning(f"D-Wave QPU failed: {e}, falling back to SA sampler")
        self.sampler = dimod.SimulatedAnnealingSampler()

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

            bqm = dimod.BinaryQuadraticModel.from_qubo(qubo_dict, offset=offset)

            # Sample
            kwargs = {"num_reads": self.num_reads}
            if self.execution_mode == "dwave_qpu":
                kwargs["annealing_time"] = 20  # microseconds

            sampleset = self.sampler.sample(bqm, **kwargs)

            # Best sample
            best = sampleset.first.sample
            binary  = np.array([best.get(v, 0) for v in var_names], dtype=float)
            weights = formulator.binary_to_weights(binary)
            weights = np.clip(weights, 0, MAX_WEIGHT)
            weights /= weights.sum()

            # QPU timing
            if self.execution_mode == "dwave_qpu":
                try:
                    self.qpu_access_time_us = (
                        sampleset.info.get('timing', {}).get('qpu_access_time')
                    )
                except Exception:
                    pass

            pr = _safe(np.dot(mu, weights))
            pk = _safe(np.sqrt(np.dot(weights, np.dot(sigma, weights))))
            sr = _safe((pr - RISK_FREE) / pk) if pk > 0 else 0.0

            energy_data = self._energy_landscape(sampleset)
            exec_time   = round(time.time() - t0, 2)

            return {
                "weights":          {t: _safe(w) for t, w in zip(tickers, weights)},
                "expected_return":  pr,
                "risk":             pk,
                "sharpe_ratio":     sr,
                "method":           "D-Wave",
                "method_note":      (f"Quantum Annealing via {self.backend_name}, "
                                     f"{n * self.n_bits} vars, {self.num_reads} reads"),
                "execution_time_seconds": exec_time,
                "backend_name":     self.backend_name,
                "execution_mode":   self.execution_mode,
                "n_qubits":         n * self.n_bits,
                "num_reads":        self.num_reads,
                "qpu_access_time_us": self.qpu_access_time_us,
                "energy_landscape": energy_data,
                "best_energy":      _safe(sampleset.first.energy),
            }

        except Exception as e:
            logger.error(f"D-Wave optimization failed: {e}")
            return self._equal_weight_fallback(tickers, mu, sigma, str(e))

    def _energy_landscape(self, sampleset) -> Dict:
        try:
            energies = [_safe(s.energy) for s in sampleset.data()]
            top50 = sorted(energies)[:50]
            return {
                "energies":   [round(e, 4) for e in top50],
                "min_energy": round(min(energies), 4),
                "max_energy": round(max(energies), 4),
                "mean_energy": round(float(np.mean(energies)), 4),
            }
        except Exception:
            return {}

    def _equal_weight_fallback(self, tickers, mu, sigma, error: str) -> Dict:
        n = len(tickers)
        w = np.ones(n) / n
        pr = _safe(np.dot(mu, w))
        pk = _safe(np.sqrt(np.dot(w, np.dot(sigma, w))))
        return {
            "weights":           {t: _safe(x) for t, x in zip(tickers, w)},
            "expected_return":   pr, "risk": pk,
            "sharpe_ratio":      _safe((pr - RISK_FREE) / pk) if pk > 0 else 0.0,
            "method":            "D-Wave (Fallback)",
            "method_note":       f"D-Wave failed ({error[:80]}), equal weights used",
            "execution_time_seconds": 0,
            "backend_name": "fallback", "execution_mode": "classical_fallback",
            "n_qubits": 0, "num_reads": 0,
            "energy_landscape": {}, "best_energy": 0.0,
        }
