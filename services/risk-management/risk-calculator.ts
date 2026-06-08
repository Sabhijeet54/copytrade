// services/risk-management/risk-calculator.ts

export interface RiskConfig {
  maxDailyLoss: number; // Percentage: e.g., 2 = 2%
  maxPositionSize: number; // Percentage: e.g., 10 = 10% of capital
  capitalAllocationPercentage: number; // Percentage: e.g., 5 = 5% of capital per trade
  minCapitalRequired: number; // Minimum capital to allow trading
}

export interface TradeQuantityCalculation {
  calculatedQuantity: number;
  riskAmount: number;
  riskPercentage: number;
  maxQuantity: number;
  message: string;
}

export class RiskCalculator {
  static calculateTradeQuantity(
    signal: {
      quantity: number;
      stopLoss?: number;
      limitPrice?: number;
    },
    account: {
      balance: number;
      dailyLoss?: number;
    },
    config: RiskConfig
  ): TradeQuantityCalculation {
    // Check daily loss limit
    const dailyLossLimit = (account.balance * config.maxDailyLoss) / 100;
    const remainingDailyCapital = dailyLossLimit - (account.dailyLoss || 0);

    if (remainingDailyCapital <= 0) {
      return {
        calculatedQuantity: 0,
        riskAmount: 0,
        riskPercentage: 0,
        maxQuantity: 0,
        message: 'Daily loss limit reached',
      };
    }

    // Calculate max quantity based on capital allocation
    const capitalAllocation = (account.balance * config.capitalAllocationPercentage) / 100;
    const maxPositionAmount = (account.balance * config.maxPositionSize) / 100;

    const availableCapital = Math.min(
      capitalAllocation,
      remainingDailyCapital,
      maxPositionAmount
    );

    if (availableCapital < config.minCapitalRequired) {
      return {
        calculatedQuantity: 0,
        riskAmount: 0,
        riskPercentage: 0,
        maxQuantity: 0,
        message: 'Insufficient capital for trading',
      };
    }

    // Calculate risk amount based on stop loss
    let riskAmount = availableCapital;
    let riskPercentage = config.capitalAllocationPercentage;

    if (signal.stopLoss && signal.limitPrice) {
      const priceRisk = Math.abs(signal.limitPrice - signal.stopLoss);
      riskAmount = Math.min(availableCapital, (account.balance * 0.01) / priceRisk);
      riskPercentage = (riskAmount / account.balance) * 100;
    }

    const calculatedQuantity = Math.floor(riskAmount / (signal.limitPrice || 100));
    const maxQuantity = Math.min(signal.quantity, calculatedQuantity);

    return {
      calculatedQuantity: maxQuantity,
      riskAmount,
      riskPercentage,
      maxQuantity,
      message: `Executing ${maxQuantity} shares with ${riskPercentage.toFixed(2)}% capital allocation`,
    };
  }

  static validateTrade(
    balance: number,
    dailyLoss: number,
    config: RiskConfig
  ): { allowed: boolean; reason?: string } {
    if (balance < config.minCapitalRequired) {
      return {
        allowed: false,
        reason: 'Insufficient capital for trading',
      };
    }

    const maxDailyLoss = (balance * config.maxDailyLoss) / 100;
    if (dailyLoss >= maxDailyLoss) {
      return {
        allowed: false,
        reason: 'Daily loss limit exceeded',
      };
    }

    return { allowed: true };
  }
}

export const DEFAULT_RISK_CONFIG: RiskConfig = {
  maxDailyLoss: 2, // Max 2% loss per day
  maxPositionSize: 10, // Max 10% of capital per position
  capitalAllocationPercentage: 5, // 5% per trade
  minCapitalRequired: 25000, // Minimum ₹25,000
};
