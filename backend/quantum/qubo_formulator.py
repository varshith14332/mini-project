"""
QUBO Formulator for Portfolio Optimization.

Converts Markowitz MVO into Quadratic Unconstrained Binary Optimization.

Encoding: Each stock weight is represented by k binary variables (budget encoding).
  k=3 bits → 8 weight levels (0%, 14.3%, 28.6% … 100%)
  k=4 bits → 16 levels (more precise, more qubits)

Weight from binary: w_i = sum_j(b_{i,j} * 2^j) / (2^k - 1)

QUBO objective:
  minimize: λ * wᵀΣw  −  μᵀw  +  penalty * (Σw_i − 1)²

This is the standard formulation in quantum finance literature
(Mugel et al. 2022, Rebentrost & Lloyd 2018).
"""

import numpy as np
from typing import Tuple


class QUBOFormulator:
    def __init__(self, n_assets: int, n_bits: int = 3,
                 risk_aversion: float = 1.0, penalty: float = 10.0):
        self.n_assets    = n_assets
        self.n_bits      = n_bits
        self.n_qubits    = n_assets * n_bits
        self.risk_aversion = risk_aversion
        self.penalty     = penalty

    def _coeff(self, bit: int) -> float:
        """Weight coefficient for bit j: 2^j / (2^k - 1)."""
        return (2 ** bit) / ((2 ** self.n_bits) - 1)

    def _idx(self, asset: int, bit: int) -> int:
        return asset * self.n_bits + bit

    def build_qubo_matrix(self, expected_returns: np.ndarray,
                          cov_matrix: np.ndarray) -> Tuple[np.ndarray, float]:
        """
        Build upper-triangular QUBO matrix Q and constant offset.
        Problem: minimize  x^T Q x + offset
        """
        n = self.n_qubits
        Q = np.zeros((n, n))
        offset = 0.0

        # ── Return term:  −μᵀw ───────────────────────────────────────
        for i in range(self.n_assets):
            for j in range(self.n_bits):
                Q[self._idx(i, j), self._idx(i, j)] -= expected_returns[i] * self._coeff(j)

        # ── Risk term:  λ * wᵀΣw ────────────────────────────────────
        for i in range(self.n_assets):
            for j in range(self.n_bits):
                for k in range(self.n_assets):
                    for l in range(self.n_bits):
                        ix1 = self._idx(i, j)
                        ix2 = self._idx(k, l)
                        val = self.risk_aversion * cov_matrix[i, k] * self._coeff(j) * self._coeff(l)
                        if ix1 == ix2:
                            Q[ix1, ix1] += val
                        elif ix1 < ix2:
                            Q[ix1, ix2] += 2 * val

        # ── Budget constraint:  penalty * (Σw_i − 1)² ───────────────
        # Linear part: −2 * penalty * Σ coeff(j) * b_{i,j}
        for i in range(self.n_assets):
            for j in range(self.n_bits):
                Q[self._idx(i, j), self._idx(i, j)] -= 2 * self.penalty * self._coeff(j)

        # Quadratic part: penalty * (Σ coeff(j) * b_{i,j})²
        for i in range(self.n_assets):
            for j in range(self.n_bits):
                for k in range(self.n_assets):
                    for l in range(self.n_bits):
                        ix1 = self._idx(i, j)
                        ix2 = self._idx(k, l)
                        val = self.penalty * self._coeff(j) * self._coeff(l)
                        if ix1 == ix2:
                            Q[ix1, ix1] += val
                        elif ix1 < ix2:
                            Q[ix1, ix2] += 2 * val

        offset += self.penalty   # constant from expanding (Σw - 1)²

        return Q, offset

    def binary_to_weights(self, binary_solution: np.ndarray) -> np.ndarray:
        """Decode binary vector → continuous portfolio weights (sum to 1)."""
        max_val = (2 ** self.n_bits) - 1
        weights = np.zeros(self.n_assets)
        for i in range(self.n_assets):
            for j in range(self.n_bits):
                weights[i] += binary_solution[self._idx(i, j)] * (2 ** j)
        weights /= max_val
        total = weights.sum()
        return weights / total if total > 0 else np.full(self.n_assets, 1.0 / self.n_assets)

    def build_qubo_dict(self, expected_returns: np.ndarray,
                        cov_matrix: np.ndarray) -> Tuple[dict, float]:
        """Return QUBO as {(var_i, var_j): coeff} dict (for dimod)."""
        Q, offset = self.build_qubo_matrix(expected_returns, cov_matrix)
        var_names = [f"x_{i}_{j}" for i in range(self.n_assets)
                     for j in range(self.n_bits)]
        qubo_dict = {}
        n = self.n_qubits
        for i in range(n):
            if Q[i, i] != 0:
                qubo_dict[(var_names[i], var_names[i])] = float(Q[i, i])
            for j in range(i + 1, n):
                if Q[i, j] != 0:
                    qubo_dict[(var_names[i], var_names[j])] = float(Q[i, j])
        return qubo_dict, offset

    def evaluate(self, weights: np.ndarray, expected_returns: np.ndarray,
                 cov_matrix: np.ndarray) -> float:
        """Portfolio objective value for given weights."""
        return (self.risk_aversion * float(np.dot(weights, np.dot(cov_matrix, weights)))
                - float(np.dot(expected_returns, weights)))
