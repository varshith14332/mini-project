"""
Quantum Noise Analyzer.

Implements:
  1. Zero Noise Extrapolation (ZNE) — standard error mitigation technique
     Runs circuit at 1×, 2×, 3× noise levels, extrapolates to 0 noise.
  2. Shot noise analysis — variance vs shot count (512 → 4096).

ZNE reference: Temme et al. 2017, Li & Benjamin 2017.
"""

import logging
import numpy as np
from typing import Dict, List

from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel, depolarizing_error
from qiskit.circuit.library import EfficientSU2

logger = logging.getLogger(__name__)


class NoiseAnalyzer:
    def __init__(self):
        self.noiseless_sim = AerSimulator()

    # ── ZNE ──────────────────────────────────────────────────────────

    def run_zne_analysis(self, n_qubits: int = 8,
                         scale_factors: List[float] = None) -> Dict:
        """
        Zero Noise Extrapolation on a sample EfficientSU2 circuit.

        Returns expectation values at each noise level + Richardson-extrapolated
        ideal (zero-noise) value.
        """
        if scale_factors is None:
            scale_factors = [1.0, 2.0, 3.0]

        n_qubits = min(n_qubits, 10)  # cap for speed
        try:
            values = []
            for scale in scale_factors:
                val = self._run_noisy_circuit(n_qubits, error_rate=0.001 * scale)
                values.append(val)

            extrapolated = self._richardson(scale_factors, values)
            noise_reduction = (
                abs(extrapolated - values[0]) / max(abs(values[0]), 1e-10) * 100
            )

            return {
                "scale_factors":       scale_factors,
                "raw_values":          [round(v, 4) for v in values],
                "extrapolated_ideal":  round(extrapolated, 4),
                "noise_reduction_pct": round(noise_reduction, 2),
                "n_qubits_used":       n_qubits,
            }
        except Exception as e:
            logger.error(f"ZNE analysis failed: {e}")
            return {"error": str(e), "scale_factors": [], "raw_values": [],
                    "extrapolated_ideal": 0.0, "noise_reduction_pct": 0.0}

    # ── Shot noise ────────────────────────────────────────────────────

    def run_shot_analysis(self, n_qubits: int = 8,
                          shot_counts: List[int] = None) -> Dict:
        """
        Measure variance of expectation value estimate vs shot count.
        Demonstrates statistical noise ∝ 1/√shots.
        """
        if shot_counts is None:
            shot_counts = [512, 1024, 2048, 4096]

        n_qubits = min(n_qubits, 10)
        try:
            variances, std_devs = [], []
            for shots in shot_counts:
                runs = [self._run_circuit(n_qubits, shots) for _ in range(5)]
                v = float(np.var(runs))
                variances.append(round(v, 6))
                std_devs.append(round(float(np.std(runs)), 6))

            return {
                "shot_counts": shot_counts,
                "variances":   variances,
                "std_devs":    std_devs,
                "n_qubits_used": n_qubits,
            }
        except Exception as e:
            logger.error(f"Shot analysis failed: {e}")
            return {"error": str(e), "shot_counts": [], "variances": [], "std_devs": []}

    # ── Helpers ───────────────────────────────────────────────────────

    def _build_noise_model(self, error_rate: float) -> NoiseModel:
        nm = NoiseModel()
        nm.add_all_qubit_quantum_error(depolarizing_error(error_rate, 1),
                                       ['u1', 'u2', 'u3', 'h', 'rx', 'ry', 'rz'])
        nm.add_all_qubit_quantum_error(depolarizing_error(error_rate * 10, 2), ['cx'])
        return nm

    def _run_noisy_circuit(self, n_qubits: int, error_rate: float) -> float:
        nm  = self._build_noise_model(error_rate)
        sim = AerSimulator(noise_model=nm)
        return self._run_circuit(n_qubits, shots=1024, sim=sim)

    def _run_circuit(self, n_qubits: int, shots: int = 1024, sim=None) -> float:
        if sim is None:
            sim = self.noiseless_sim
        circ = EfficientSU2(n_qubits, reps=1)
        params = np.random.uniform(0, np.pi, circ.num_parameters)
        bound  = circ.assign_parameters(params)
        bound.measure_all()
        counts = sim.run(bound, shots=shots).result().get_counts()
        total  = sum(counts.values())
        zero   = counts.get('0' * n_qubits, 0)
        return zero / total

    @staticmethod
    def _richardson(scales: List[float], values: List[float]) -> float:
        """Richardson extrapolation: fit polynomial, evaluate at scale=0."""
        if len(scales) < 2:
            return values[0]
        deg   = min(len(scales) - 1, 2)
        coeffs = np.polyfit(scales, values, deg)
        return float(np.polyval(coeffs, 0))
