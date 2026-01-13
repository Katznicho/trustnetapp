export const formatCurrency = (amount: number, currency: string = 'UGX', fractionDigits: number = 0) =>
  new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);

