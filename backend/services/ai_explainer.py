"""
AI Portfolio Explanation — Claude API with rule-based fallback.

Uses Anthropic Claude to generate genuine reasoning about the portfolio.
Falls back to rule-based templates if the API key is missing or quota exceeded.
"""

import os
import logging

logger = logging.getLogger(__name__)

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")


def _rule_based(weights: dict, expected_return: float,
                risk: float, method: str, sharpe: float = None,
                cvar: float = None) -> str:
    """Deterministic fallback explanation."""
    sorted_assets = sorted(weights.items(), key=lambda x: x[1], reverse=True)
    top_assets    = [a for a, w in sorted_assets if w > 0.05]

    label = "Quantum-Inspired (Simulated Annealing)" if method == "quantum" else "Classical Markowitz"
    lines = [f"**{label} Optimizer**\n"]
    lines.append(f"- Expected annual return: **{expected_return*100:.2f}%**")
    lines.append(f"- Portfolio volatility: **{risk*100:.2f}%**")
    if sharpe is not None:
        lines.append(f"- Sharpe ratio: **{sharpe:.2f}** (risk-adjusted return per unit of risk)")
    if cvar is not None:
        lines.append(f"- CVaR 95%: **{cvar*100:.2f}%** daily (expected loss on the worst 5% of days)")

    lines.append("")
    if not top_assets:
        lines.append("Weights spread evenly — no single dominant position.")
    elif len(top_assets) == 1:
        lines.append(f"Concentrated in **{top_assets[0]}**, which offered the best risk-adjusted return.")
    else:
        top3 = top_assets[:3]
        lines.append(f"Largest positions: **{', '.join(top3)}**.")
        if len(top_assets) > 3:
            lines.append(f"Diversified across {len(top_assets)} assets in total.")

    if method == "quantum":
        lines.append("\nSimulated Annealing explores the solution space probabilistically "
                     "(analogous to quantum tunneling), escaping local optima that "
                     "gradient-based classical solvers can get trapped in. "
                     "Position size is capped at 40% to avoid concentration risk.")
    else:
        lines.append("\nMarkowitz Mean-Variance minimizes portfolio variance for a given "
                     "expected return, using the historical covariance structure between assets. "
                     "Position size is capped at 40% to avoid over-concentration.")

    return "\n".join(lines)


def _claude_explanation(weights: dict, expected_return: float,
                        risk: float, method: str,
                        sharpe: float = None, cvar: float = None) -> str:
    """Call Claude claude-haiku-4-5-20251001 for a genuine portfolio explanation."""
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)

        top = sorted(weights.items(), key=lambda x: x[1], reverse=True)
        top_str = ", ".join(f"{t} ({w*100:.1f}%)" for t, w in top if w > 0.01)

        metrics = f"Expected return: {expected_return*100:.2f}%, Volatility: {risk*100:.2f}%"
        if sharpe is not None:
            metrics += f", Sharpe: {sharpe:.2f}"
        if cvar is not None:
            metrics += f", CVaR-95: {cvar*100:.2f}% daily loss"

        method_label = ("Quantum-Inspired Simulated Annealing"
                        if method == "quantum" else "Classical Markowitz MVO")

        prompt = (
            f"You are a portfolio analyst. Explain this {method_label} portfolio result "
            f"to an investor in 3–4 sentences. Be specific about the numbers. "
            f"Do not use generic boilerplate. Do not claim guaranteed returns.\n\n"
            f"Portfolio allocations: {top_str}\n"
            f"Performance metrics: {metrics}\n\n"
            f"Cover: (1) what the allocation pattern tells us, "
            f"(2) what the risk metrics mean practically, "
            f"(3) one honest caveat about relying on historical data."
        )

        message = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=300,
            messages=[{"role": "user", "content": prompt}]
        )
        return message.content[0].text.strip()

    except Exception as e:
        logger.warning(f"Claude API call failed ({e}), using rule-based fallback.")
        return None


def generate_portfolio_explanation(weights: dict, expected_return: float,
                                   risk: float, method: str = "classical",
                                   sharpe: float = None, cvar: float = None) -> str:
    """
    Generate a natural language explanation of the portfolio.
    Uses Claude if ANTHROPIC_API_KEY is set, else rule-based templates.
    """
    if ANTHROPIC_API_KEY:
        result = _claude_explanation(weights, expected_return, risk,
                                     method, sharpe, cvar)
        if result:
            return result

    return _rule_based(weights, expected_return, risk, method, sharpe, cvar)
