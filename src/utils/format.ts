export const formatCurrency = (amount: number, currency: string = 'UGX', fractionDigits: number = 0) =>
  new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);

export const formatUgandaPhone = (phone: string): string => {
  let cleaned = phone.replace(/\D/g, '');
  if (!cleaned) {
    return '';
  }
  if (cleaned.startsWith('0')) {
    cleaned = `256${cleaned.substring(1)}`;
  } else if (!cleaned.startsWith('256')) {
    cleaned = `256${cleaned}`;
  }
  return cleaned;
};

export const getLoanPhoneNumber = (loan?: Record<string, any> | null): string => {
  if (!loan) {
    return '';
  }
  return (
    loan.phoneNo ||
    loan.phoneNumber ||
    loan.customerPhoneNo ||
    loan.customerPhone ||
    loan.mobileNo ||
    loan.mobilePhoneNo ||
    ''
  );
};

