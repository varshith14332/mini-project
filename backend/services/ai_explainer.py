def generate_portfolio_explanation(weights, expected_return, risk, method="classical"):
    """
    Generates a natural language explanation of the portfolio allocation.
    Option A: Rule-based generation (deterministic).
    """
    
    # Identify top assets
    sorted_assets = sorted(weights.items(), key=lambda x: x[1], reverse=True)
    top_assets = [asset for asset, weight in sorted_assets if weight > 0.05]
    
    if not top_assets:
        return f"The {method} optimizer distributed the weights evenly across the portfolio to minimize risk."
    
    explanation = f"The {method} optimizer selected a portfolio with an expected annual return of {expected_return*100:.2f}% "
    explanation += f"and a volatility (risk) of {risk*100:.2f}%. "
    
    if len(top_assets) == 1:
        explanation += f"It heavily concentrated the allocation in {top_assets[0]}, which indicates that this asset offered the best risk-adjusted return profile among the selections."
    elif len(top_assets) <= 3:
        names = ", ".join(top_assets[:-1]) + f" and {top_assets[-1]}"
        explanation += f"The allocation is primarily focused on {names}. These assets likely provided strong expected returns while maintaining lower correlation with each other, effectively diversifying the portfolio's risk."
    else:
        top_3 = [a for a in top_assets[:3]]
        explanation += f"The model diversified across {len(top_assets)} primary assets, with the largest positions in {top_3[0]}, {top_3[1]}, and {top_3[2]}. "
        explanation += "This broad diversification strategy limits exposure to any single asset's downside while capturing the blended growth potential."
        
    if method == "quantum":
        explanation += " By leveraging quantum-inspired combinatorial optimization (QAOA), the system efficiently navigated the complex solution space of possible allocations to find this optimal configuration."
    else:
        explanation += " The classical Markowitz model achieved this by balancing the covariance between assets against their historical average returns."
        
    return explanation
