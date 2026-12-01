export type Agent = {
  id: string;
  name: string;
  username: string;
  /** True when the agent signed in with a temporary password and must set a new one. */
  mustChangePassword?: boolean;
};

export type Client = {
  id: string;
  name: string;
  phoneNumber: string;
  loanProduct: string;
  onboardedAt: string;
  email?: string;
  address?: string;
  nationalId?: string;
  customerNo?: string;
};

export type AuthResponse = {
  token: string;
  agent: Agent;
};

export type Payment = {
  id: string;
  clientId: string;
  clientName: string;
  amount: number;
  reference?: string;
  paidAt: string;
};

export type Deposit = {
  id: string;
  clientId: string;
  customerName?: string;
  clientName?: string;
  amount: number;
  reference?: string;
  referenceNumber?: string;
  depositedAt: string;
};

export type Loan = {
  id?: string;
  loanId?: string;
  customerId?: string;
  customerNo?: string;
  customerName?: string;
  loanProduct?: string;
  loanAmount?: number;
  outstandingBalance?: number;
  dueDate?: string;
  status?: string;
  [key: string]: any;
};

export type SavingsCustomer = {
  id?: string;
  customerId?: string;
  customerNo?: string;
  customerName?: string;
  phoneNo?: string;
  phoneNumber?: string;
  savingsBalance?: number;
  accountType?: string;
  [key: string]: any;
};

export type CollectionDue = {
  id?: string;
  customerId?: string;
  customerNo?: string;
  customerName?: string;
  loanId?: string;
  loanProduct?: string;
  dueAmount?: number;
  dueDate?: string;
  daysOverdue?: number;
  [key: string]: any;
};

