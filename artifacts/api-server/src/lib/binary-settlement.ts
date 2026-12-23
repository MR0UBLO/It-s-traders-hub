/**
 * Single source of truth for binary-trade payout math.
 * The stake is deducted when the trade opens, so on a win the wallet receives
 * the original stake plus the profit. On a loss, nothing is credited because
 * the stake has already been deducted.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateBinarySettlement(
  stake: number,
  payoutPercent: number,
  win: boolean,
) {
  const normalizedStake = roundCurrency(stake);
  const normalizedPayoutPercent = Number.isFinite(payoutPercent) ? payoutPercent : 95;

  if (!win) {
    return {
      profit: roundCurrency(-normalizedStake),
      returnAmount: 0,
    };
  }

  const profit = roundCurrency(normalizedStake * (normalizedPayoutPercent / 100));
  return {
    profit,
    returnAmount: roundCurrency(normalizedStake + profit),
  };
}


/**
 * Resolve a binary trade against the exact executable quote used at settlement.
 * BUY wins only above entry; SELL wins only below entry. Equality is a loss.
 * Invalid prices/directions fail closed rather than creating a neutral win.
 */
export function isBinaryTradeWin(
  direction: string,
  entryPrice: number,
  closePrice: number,
  confirmationPip: number,
): boolean {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(closePrice) || closePrice <= 0 ||
      !Number.isFinite(confirmationPip) || confirmationPip <= 0) {
    return false;
  }
  // The entry already includes the one-time five-pip adjustment. Settlement
  // compares the normal chart price and requires one further favorable pip.
  if (direction === "buy") return closePrice >= entryPrice + confirmationPip;
  if (direction === "sell") return closePrice <= entryPrice - confirmationPip;
  return false;
}
