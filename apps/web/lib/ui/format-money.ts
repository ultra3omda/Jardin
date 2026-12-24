const THREE_DECIMALS = { minimumFractionDigits: 3, maximumFractionDigits: 3 };

/** An amount as it is read here, with the millimes: `1 250,500`. The API sends some as text. */
export function amountText(amount: number | string): string {
  return Number(amount).toLocaleString('fr-FR', THREE_DECIMALS);
}

/** An amount with its currency: `1 250,500 TND`. */
export function formatMoney(amount: number | string, currency = 'TND'): string {
  return `${amountText(amount)} ${currency}`;
}
