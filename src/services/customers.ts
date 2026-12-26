import type { CollectionDue, Loan, SavingsCustomer } from '@/types';
import api from './api';

export interface Customer {
  id?: string;
  name?: string;
  firstName?: string;
  otherNames?: string;
  fullName?: string; // For backward compatibility
  customerName?: string;
  customerNo?: string;
  phoneNo?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
  nationalId?: string;
  loanProduct?: string;
  agentId?: string;
  [key: string]: any; // For additional fields from API
}

export interface LoanProduct {
  id?: string;
  name?: string;
  code?: string;
  description?: string;
  [key: string]: any;
}

export interface PaymentMethod {
  id?: string;
  name?: string;
  code?: string;
  [key: string]: any;
}

export interface AgentDashboard {
  totalCustomers?: number;
  totalCommission?: number;
  totalCollected?: number;
  recentCustomers?: Customer[];
  myClients?: number;
  myLoans?: number;
  myClosedLoans?: number;
  openTransactions?: number;
  openTransactionsAmount?: number;
  myCollections?: number;
  myCollectionsAmount?: number;
  openRegistrations?: number;
  openLoanCollections?: number;
  openCustomerDeposits?: number;
  submittedRegistrations?: number;
  approvedRegistrations?: number;
  myLoansDueToday?: number;
  myOverdueLoans?: number;
  [key: string]: any;
}

export interface Registration {
  registrationNo?: string;
  customerName?: string;
  customerNo?: string;
  phoneNo?: string;
  email?: string;
  address?: string;
  address2?: string;
  city?: string;
  customerType?: string;
  gender?: string;
  identificationType?: string;
  identificationNo?: string;
  customer_photo?: string; // Base64 encoded photo
  status?: string;
  submittedDate?: string;
  approvedDate?: string;
  [key: string]: any;
}

/**
 * Get agent dashboard data
 */
export async function getAgentDashboard(agentId: string): Promise<AgentDashboard> {
  try {
    const response = await api.post('/AgentDashboard', {
      agentId,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch dashboard data');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data || {};
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch dashboard data';
    throw new Error(message);
  }
}

/**
 * Get agent's customers
 */
export async function getAgentCustomers(agentId: string): Promise<Customer[]> {
  try {
    const response = await api.post('/GetAgentCustomers', {
      agentId,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customers');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    // Handle array or object response
    let customers: Customer[] = [];
    if (Array.isArray(data)) {
      customers = data;
    } else if (data && Array.isArray(data.customers)) {
      customers = data.customers;
    } else if (data && typeof data === 'object') {
      // Check if it's an object with numeric keys (array-like object)
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        // Convert object with numeric keys to array
        customers = Object.values(data) as Customer[];
      } else {
      // If it's an object, try to extract customers array
        customers = Object.values(data).filter(Array.isArray).flat() as Customer[];
      }
    }

    return customers;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customers';
    throw new Error(message);
  }
}

/**
 * Get all customers
 */
export async function getCustomers(): Promise<Customer[]> {
  try {
    
    const response = await api.post('/GetAllCustomers');


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customers');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    let customers: Customer[] = [];
    if (Array.isArray(data)) {
      customers = data;
    } else if (data && Array.isArray(data.customers)) {
      customers = data.customers;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        customers = Object.values(data) as Customer[];
      } else {
        customers = Object.values(data).filter(Array.isArray).flat() as Customer[];
      }
    }


    return customers;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customers';
    throw new Error(message);
  }
}

/**
 * Create a new customer
 */
export async function createCustomer(
  customerData: Partial<Customer> & {
    salutation?: string;
    alternativePhoneNo?: string;
    address2?: string;
    city?: string;
    dateofBirth?: string; // Format: YYYY-MM-DD
    gender?: 'male' | 'female';
    identificationType?: 'National ID' | 'Passport' | 'Driving License';
    identificationNumber?: string;
    customer_photo?: string; // Base64 encoded image (without data URI prefix)
    Documents?: Array<{
      document_type: string;
      file_name: string;
      content: string; // Base64 encoded image (without data URI prefix)
    }>;
  },
  agentId: string
): Promise<Customer> {
  try {
    // Prepare customer data object matching the expected JSON format
    // Only include fields with actual values to avoid undefined/null issues
    const customerObj: any = {};

    // Required fields
    customerObj.salutation = (customerData.salutation || 'MR').trim();
    // Use firstName and otherNames if provided, otherwise fallback to fullName for backward compatibility
    if (customerData.firstName) {
      customerObj.firstName = customerData.firstName.trim();
    }
    if (customerData.otherNames) {
      customerObj.otherNames = customerData.otherNames.trim();
    }
    
    // Always create fullName for backend compatibility (backend requires it)
    // Combine firstName and otherNames if available, otherwise use provided fullName
    if (customerData.firstName && customerData.otherNames) {
      customerObj.fullName = `${customerData.firstName.trim()} ${customerData.otherNames.trim()}`.trim();
    } else if (customerData.firstName) {
      customerObj.fullName = customerData.firstName.trim();
    } else if (customerData.otherNames) {
      customerObj.fullName = customerData.otherNames.trim();
    } else if (customerData.fullName || customerData.name) {
      customerObj.fullName = (customerData.fullName || customerData.name || '').trim();
    }
    customerObj.phoneNo = (customerData.phoneNo || customerData.phoneNumber || '').trim();
    customerObj.email = (customerData.email || '').trim() || `${(customerData.phoneNo || customerData.phoneNumber || '').trim().replace(/\s+/g, '')}@trustnet.local`;
    customerObj.address = (customerData.address || '').trim();
    customerObj.city = (customerData.city || '').trim();
    customerObj.dateofBirth = (customerData.dateofBirth || '').trim();
    customerObj.gender = (customerData.gender || 'male').trim();
    customerObj.identificationNumber = (customerData.identificationNumber || customerData.nationalId || '').trim();
    // ID is optional: only send a type when a number was provided
    customerObj.identificationType = customerObj.identificationNumber
      ? (customerData.identificationType || 'National ID').trim()
      : '';

    // Optional fields - only add if they have values
    if (customerData.alternativePhoneNo && customerData.alternativePhoneNo.trim()) {
      customerObj.alternativePhoneNo = customerData.alternativePhoneNo.trim();
    }
    if (customerData.address2 && customerData.address2.trim()) {
      customerObj.address2 = customerData.address2.trim();
    }

    // Handle customer photo - extract base64 from data URI if needed
    let photoBase64 = '';
    try {
      if (customerData.customer_photo) {
        // If it's a data URI, extract the base64 part
        if (customerData.customer_photo.startsWith('data:image')) {
          const parts = customerData.customer_photo.split(',');
          photoBase64 = parts.length > 1 ? parts[1] : customerData.customer_photo;
        } else {
          photoBase64 = customerData.customer_photo;
        }

        // Only add customer_photo if we have valid base64 data
        // Photos are optional, so we skip if not provided or invalid
        if (photoBase64 && photoBase64.trim().length > 0) {
          const trimmedBase64 = photoBase64.trim();
          
          // Validate it looks like base64 (basic check)
          const base64Pattern = /^[A-Za-z0-9+/=\s]+$/;
          if (base64Pattern.test(trimmedBase64)) {
            // Remove any whitespace from base64
            const cleanBase64 = trimmedBase64.replace(/\s/g, '');
            
            // Check size - if too large, skip it (photos are optional)
            // Limit to reasonable size to avoid SOAP service issues
            if (cleanBase64.length > 5000000) {
              // Skip adding photo if too large
            } else {
              customerObj.customer_photo = cleanBase64;
            }
          } else {
          }
        }
      }
    } catch (photoError) {
      // Continue without photo if there's an error
    }

    // Handle Documents array - validate and add if provided
    if (customerData.Documents && Array.isArray(customerData.Documents) && customerData.Documents.length > 0) {
      try {
        const validDocuments: Array<{
          document_type: string;
          file_name: string;
          content: string;
        }> = [];

        for (const doc of customerData.Documents) {
          // Validate document structure
          if (doc && doc.document_type && doc.file_name && doc.content) {
            let contentBase64 = doc.content;
            
            // Extract base64 from data URI if needed
            if (contentBase64.startsWith('data:image')) {
              const parts = contentBase64.split(',');
              contentBase64 = parts.length > 1 ? parts[1] : contentBase64;
            }

            // Validate base64 format
            const base64Pattern = /^[A-Za-z0-9+/=\s]+$/;
            const trimmedBase64 = contentBase64.trim();
            
            if (base64Pattern.test(trimmedBase64)) {
              const cleanBase64 = trimmedBase64.replace(/\s/g, '');
              
              // Check size - skip if too large
              if (cleanBase64.length <= 5000000) {
                validDocuments.push({
                  document_type: doc.document_type.trim(),
                  file_name: doc.file_name.trim(),
                  content: cleanBase64,
                });
              } else {
              }
            } else {
            }
          } else {
          }
        }

        // Only add Documents array if we have valid documents
        if (validDocuments.length > 0) {
          customerObj.Documents = validDocuments;
        }
      } catch (docError) {
        // Continue without documents if there's an error
      }
    }

    // Validate required fields
    if (!customerObj.fullName || !customerObj.phoneNo) {
      throw new Error('Full name and phone number are required');
    }

    // Remove any undefined or null values to ensure clean JSON
    Object.keys(customerObj).forEach(key => {
      if (customerObj[key] === undefined || customerObj[key] === null || customerObj[key] === '') {
        // Keep empty strings for required fields, but remove undefined/null
        if (customerObj[key] === undefined || customerObj[key] === null) {
          delete customerObj[key];
        }
      }
    });

    // Convert to JSON string and validate it's valid JSON
    let customerJson: string;
    try {
      customerJson = JSON.stringify(customerObj);
      // Validate JSON by parsing it back
      const parsed = JSON.parse(customerJson);
      
      // Additional validation - ensure no undefined values made it through
      const hasUndefined = Object.values(parsed).some(val => val === undefined);
      if (hasUndefined) {
        throw new Error('JSON contains undefined values');
      }
    } catch (jsonError: any) {
      throw new Error(`Invalid customer data format: ${jsonError.message}`);
    }

    let response;
    try {
      response = await api.post('/CreateCustomer', {
      customerJson,
      agentId,
    });
    } catch (apiError: any) {
      throw apiError;
    }

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to create customer');
    }

    // The SOAP service returns the registration number in return_value
    // Response format from Laravel: { response: 'success', data: '25CREG00017' }
    // The Laravel controller already extracts return_value from SOAP response
    let data = response.data.data;
    
    // Handle different response formats
    let registrationNo: string | null = null;
    
    if (typeof data === 'string') {
      // If data is a string, it's the registration number directly (e.g., "25CREG00017")
      registrationNo = data;
    } else if (data && typeof data === 'object') {
      // If data is an object, check for return_value or registrationNo
      registrationNo = data.return_value || 
                       data.registrationNo || 
                       data.registration_number ||
                       data.registrationNumber ||
                       null;
    }

    // Return the data with registration number
    return {
      ...customerData,
      registrationNo: registrationNo || undefined,
      return_value: registrationNo || undefined,
    } as Customer;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to create customer';
    throw new Error(message);
  }
}

/**
 * Get loan products
 */
export async function getLoanProducts(): Promise<LoanProduct[]> {
  try {
    const response = await api.post('/GetLoanProducts');

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch loan products');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.products)) {
      return data.products;
    } else if (data && typeof data === 'object') {
      return Object.values(data).filter(Array.isArray).flat() as LoanProduct[];
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch loan products';
    throw new Error(message);
  }
}

/**
 * Get payment methods
 */
export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  try {
    const response = await api.post('/GetPaymentMethods');

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch payment methods');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.methods)) {
      return data.methods;
    } else if (data && typeof data === 'object') {
      return Object.values(data).filter(Array.isArray).flat() as PaymentMethod[];
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch payment methods';
    throw new Error(message);
  }
}

/**
 * Get loan customers
 */
export async function getLoanCustomers(): Promise<Customer[]> {
  try {
    
    const response = await api.post('/GetLoanCustomers');


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch loan customers');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    // Handle array or object response
    let customers: Customer[] = [];
    if (Array.isArray(data)) {
      customers = data;
    } else if (data && Array.isArray(data.customers)) {
      customers = data.customers;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        customers = Object.values(data) as Customer[];
      } else {
        customers = Object.values(data).filter(Array.isArray).flat() as Customer[];
      }
    }


    return customers;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch loan customers';
    throw new Error(message);
  }
}

/**
 * Get current savings customers
 */
export async function getCurrentSavingsCustomers(): Promise<SavingsCustomer[]> {
  try {
    // Console log the request
    
    const response = await api.post('/GetCurrentSavingsCustomers');

    // Console log the raw backend response

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch savings customers');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    // Handle array or object response
    let customers: SavingsCustomer[] = [];
    if (Array.isArray(data)) {
      customers = data;
    } else if (data && Array.isArray(data.customers)) {
      customers = data.customers;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        customers = Object.values(data) as SavingsCustomer[];
      } else {
        customers = Object.values(data).filter(Array.isArray).flat() as SavingsCustomer[];
      }
    }

    if (customers.length > 0) {
    }

    return customers;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch savings customers';
    throw new Error(message);
  }
}

/**
 * Get agent loans
 */
export async function getAgentLoans(agentId: string): Promise<Loan[]> {
  try {
    
    const response = await api.post('/GetAgentLoans', {
      agentId,
    });


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch agent loans');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    // Handle array or object response
    let loans: Loan[] = [];
    if (Array.isArray(data)) {
      loans = data;
    } else if (data && Array.isArray(data.loans)) {
      loans = data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        loans = Object.values(data) as Loan[];
      } else {
        loans = Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }


    return loans;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch agent loans';
    throw new Error(message);
  }
}

/**
 * Get agent overdue loans
 */
export async function getAgentOverdueLoans(agentId: string): Promise<Loan[]> {
  try {
    const response = await api.post('/GetAgentOverdueLoans', {
      agentId,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch agent overdue loans');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    // Handle array or object response
    let loans: Loan[] = [];
    if (Array.isArray(data)) {
      loans = data;
    } else if (data && Array.isArray(data.loans)) {
      loans = data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        loans = Object.values(data) as Loan[];
      } else {
        loans = Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }

    return loans;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch agent overdue loans';
    throw new Error(message);
  }
}

/**
 * Get agent loans due today
 */
export async function getAgentLoansDueToday(agentId: string): Promise<Loan[]> {
  try {
    const response = await api.post('/GetAgentLoansDueToday', {
      agentId,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch agent loans due today');
    }

    const data = typeof response.data.data === 'string'
      ? JSON.parse(response.data.data)
      : response.data.data;

    // Handle array or object response
    let loans: Loan[] = [];
    if (Array.isArray(data)) {
      loans = data;
    } else if (data && Array.isArray(data.loans)) {
      loans = data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));

      if (hasNumericKeys) {
        loans = Object.values(data) as Loan[];
      } else {
        loans = Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }

    return loans;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch agent loans due today';
    throw new Error(message);
  }
}

/**
 * Get all overdue loans
 */
export async function getOverdueLoans(): Promise<Loan[]> {
  try {
    const response = await api.post('/GetOverdueLoans');

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch overdue loans');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    // Handle array or object response
    let loans: Loan[] = [];
    if (Array.isArray(data)) {
      loans = data;
    } else if (data && Array.isArray(data.loans)) {
      loans = data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        loans = Object.values(data) as Loan[];
      } else {
        loans = Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }

    return loans;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch overdue loans';
    throw new Error(message);
  }
}

/**
 * Get loan collections due
 */
/**
 * Collections due for one agent. LoanCollectionsDue covers the whole company and has no
 * agent field, so keep only the instalments on this agent's own loans (GetAgentLoans).
 * This matches the dashboard's myCollections / myCollectionsAmount. Oldest due first.
 */
export async function getAgentCollectionsDue(agentId: string): Promise<CollectionDue[]> {
  const [collections, loans] = await Promise.all([getLoanCollectionsDue(), getAgentLoans(agentId)]);
  const agentLoanNos = new Set(loans.map((loan: any) => String(loan.loanNo ?? loan.id ?? '')).filter(Boolean));
  return collections
    .filter((c: any) => agentLoanNos.has(String(c.loanNo ?? '')))
    .sort((a: any, b: any) => String(a.dueDate ?? '').localeCompare(String(b.dueDate ?? '')));
}

export async function getLoanCollectionsDue(): Promise<CollectionDue[]> {
  try {
    
    const response = await api.post('/LoanCollectionsDue');


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch loan collections due');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    // Handle array or object response
    let collections: CollectionDue[] = [];
    if (Array.isArray(data)) {
      collections = data;
    } else if (data && Array.isArray(data.collections)) {
      collections = data.collections;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        collections = Object.values(data) as CollectionDue[];
      } else {
        collections = Object.values(data).filter(Array.isArray).flat() as CollectionDue[];
      }
    }


    return collections;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch loan collections due';
    throw new Error(message);
  }
}

/**
 * Create customer deposit
 */
export async function createCustomerDeposit(
  customerNo: string,
  agentId: string,
  amount: number
): Promise<boolean> {
  try {
    const response = await api.post('/CreateCustomerDeposit', {
      customerNo,
      agentId,
      amount,
    });

    // Console log the raw backend response

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to create deposit');
    }

    return response.data.data === true || response.data.data === 1 || response.data.data === '1';
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to create deposit';
    throw new Error(message);
  }
}

/**
 * Create loan repayment
 */
export async function createLoanRepayment(
  loanNo: string,
  agentId: string,
  amount: number
): Promise<boolean> {
  try {
    const response = await api.post('/CreateLoanRepayment', {
      loanNo,
      agentId,
      amount,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to create loan repayment');
    }

    return response.data.data === true || response.data.data === 1 || response.data.data === '1';
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to create loan repayment';
    throw new Error(message);
  }
}

/**
 * Register loan repayment
 */
export async function registerLoanRepayment(
  loanNo: string,
  agentId: string,
  amount: number
): Promise<any> {
  try {
    const response = await api.post('/RegisterLoanRepayment', {
      loanNo,
      agentId,
      amount,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to register loan repayment');
    }

    return response.data.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to register loan repayment';
    throw new Error(message);
  }
}

export type StkProvider = 'airtel' | 'mtn';

function getStkResultMessage(data: any, fallback: string): string {
  if (typeof data === 'string' && data.trim()) {
    return data;
  }
  if (data && typeof data === 'object') {
    return data.message || data.Message || data.status || data.Status || fallback;
  }
  return fallback;
}

/**
 * Send Airtel Money or MTN MoMo STK push for a loan repayment
 */
export async function sendLoanRepaymentStkPush(
  provider: StkProvider,
  loanNo: string,
  phoneNo: string,
  payAmount: number
): Promise<string> {
  const endpoint =
    provider === 'airtel' ? '/SendAirtelMoneyLoanRepayment' : '/SendMTNMoMoLoanRepayment';
  const providerLabel = provider === 'airtel' ? 'Airtel Money' : 'MTN MoMo';

  try {
    const response = await api.post(
      endpoint,
      {
        loanNo,
        phoneNo,
        payAmount,
      },
      { timeout: 90_000 }
    );

    if (response.data.response === 'error') {
      throw new Error(response.data.message || `Failed to send ${providerLabel} STK push`);
    }

    return getStkResultMessage(
      response.data.data,
      `${providerLabel} STK push sent. Ask the customer to approve the payment on their phone.`
    );
  } catch (error: any) {
    const message =
      error.response?.data?.message ||
      error.message ||
      `Failed to send ${providerLabel} STK push`;
    throw new Error(message);
  }
}

/**
 * Get loan repayment history for an agent
 */
export async function getLoanRepaymentHistory(
  agentId: string,
  startDate?: string,
  endDate?: string
): Promise<any> {
  try {
    const requestBody: any = { agentId };
    if (startDate) {
      requestBody.startDate = startDate;
    }
    if (endDate) {
      requestBody.endDate = endDate;
    }

    const response = await api.post('/GetLoanRepaymentHistory', requestBody);


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to get loan repayment history');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      if (data.length > 0) {
      }
    } else if (data && typeof data === 'object') {
    }

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to get loan repayment history';
    throw new Error(message);
  }
}

/**
 * Get savings deposit history for an agent
 */
export async function getSavingsDepositHistory(
  agentId: string,
  startDate?: string,
  endDate?: string
): Promise<any> {
  try {
    const requestBody: any = { agentId };
    if (startDate) {
      requestBody.startDate = startDate;
    }
    if (endDate) {
      requestBody.endDate = endDate;
    }

    const response = await api.post('/GetSavingsDepositHistory', requestBody);


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to get savings deposit history');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to get savings deposit history';
    throw new Error(message);
  }
}

/**
 * Get customer account transaction history (ledger entries)
 * Uses GetCustomerLedgerEntries endpoint
 * SOAP service only accepts customerNo parameter
 */
export async function getCustomerAccountTransactionHistory(
  customerNo: string
): Promise<any> {
  try {
    const requestBody = {
      customerNo, // Required - matches SOAP service parameter
    };

    const response = await api.post('/GetCustomerLedgerEntries', requestBody);

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch transaction history');
    }

    const data = response.data.data;
    
    // Parse if it's a string
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch {
        return data;
      }
    }

    return data || [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch transaction history';
    throw new Error(message);
  }
}

/**
 * Get customer account statement (PDF)
 */
export async function getCustomerAccountStatement(
  customerAccountNo: string,
  startingDate: string,
  endingDate: string
): Promise<any> {
  try {
    const response = await api.post('/CustomerAccountStatement', {
      customerAccountNo,
      startingDate,
      endingDate,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch account statement');
    }

    // The API returns a base64 PDF string directly in the data field
    // Check if it's a base64 string (PDF)
    const data = response.data.data;
    
    // If it's a string and looks like base64, return it as is
    if (typeof data === 'string' && data.length > 100) {
      // Check if it's base64 (contains only base64 characters)
      const base64Regex = /^[A-Za-z0-9+/=]+$/;
      if (base64Regex.test(data.replace(/\s/g, ''))) {
        return data; // Return base64 PDF string
      }
      
      // Try to parse as JSON if it's not base64
      try {
        return JSON.parse(data);
      } catch {
        return data;
      }
    }

    // If it's already an object, return it
    return data || {};
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch account statement';
    throw new Error(message);
  }
}

/**
 * Get customer accounts
 */
export async function getCustomerAccounts(customerNo: string): Promise<any[]> {
  try {
    const response = await api.post('/CustomerAccounts', {
      customerNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customer accounts');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.accounts)) {
      return data.accounts;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as any[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as any[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customer accounts';
    throw new Error(message);
  }
}

/**
 * Get salutations
 */
export interface Salutation {
  code: string;
  description: string;
}

export async function getSalutations(): Promise<Salutation[]> {
  try {
    const response = await api.post('/GetSalutations');


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch salutations');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;


    if (Array.isArray(data)) {
      // Check if it's an array of objects with code/description
      if (data.length > 0 && typeof data[0] === 'object' && data[0].code) {
        return data as Salutation[];
      } else {
        // Legacy: array of strings
        return data.map((item: string) => ({ code: item, description: item }));
      }
    } else if (data && Array.isArray(data.salutations)) {
      return data.salutations as Salutation[];
    } else if (data && typeof data === 'object') {
      const values = Object.values(data).filter(Array.isArray).flat();
      return values as Salutation[];
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch salutations';
    throw new Error(message);
  }
}

/**
 * View customer account
 */
export async function viewCustomerAccount(customerNo: string): Promise<any> {
  try {
    const response = await api.post('/ViewCustomerAccount', {
      customerNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customer account');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data || {};
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customer account';
    throw new Error(message);
  }
}

/**
 * Get customer accounts (alternative endpoint)
 */
export async function getCustomerAccountsAlt(customerNo: string): Promise<any[]> {
  try {
    const response = await api.post('/GetCustomerAccounts', {
      customerNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customer accounts');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.accounts)) {
      return data.accounts;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as any[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as any[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customer accounts';
    throw new Error(message);
  }
}

/**
 * Receive customer registration fee
 */
export async function receiveCustomerRegistrationFee(
  registrationNo: string
): Promise<any> {
  try {
    const payload = {
      registrationNo,
    };


    const response = await api.post('/ReceiveCustomerRegistrationFee', payload);


    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to receive registration fee');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data || {};
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to receive registration fee';
    throw new Error(message);
  }
}

/**
 * Get submitted registrations
 */
export async function getSubmittedRegistrations(agentId?: string): Promise<Registration[]> {
  try {
    const payload: any = {};
    if (agentId) {
      payload.agentId = agentId;
    }

    const response = await api.post('/GetSubmittedRegistrations', payload);

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch submitted registrations');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.registrations)) {
      return data.registrations;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as Registration[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as Registration[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch submitted registrations';
    throw new Error(message);
  }
}

/**
 * Get approved registrations
 */
export async function getApprovedRegistrations(agentId?: string): Promise<Registration[]> {
  try {
    const payload: any = {};
    if (agentId) {
      payload.agentId = agentId;
    }

    const response = await api.post('/GetApprovedRegistrations', payload);

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch approved registrations');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.registrations)) {
      return data.registrations;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as Registration[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as Registration[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch approved registrations';
    throw new Error(message);
  }
}

/**
 * Get customer loans
 */
export async function getCustomerLoans(customerNo: string): Promise<Loan[]> {
  try {
    const response = await api.post('/GetCustomerLoans', {
      customerNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch customer loans');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.loans)) {
      return data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as Loan[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch customer loans';
    throw new Error(message);
  }
}

/**
 * Get all loans
 */
export async function getAllLoans(): Promise<Loan[]> {
  try {
    const response = await api.post('/GetAllLoans');

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch all loans');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    if (Array.isArray(data)) {
      return data;
    } else if (data && Array.isArray(data.loans)) {
      return data.loans;
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      const hasNumericKeys = keys.length > 0 && keys.every(key => !isNaN(Number(key)));
      
      if (hasNumericKeys) {
        return Object.values(data) as Loan[];
      } else {
        return Object.values(data).filter(Array.isArray).flat() as Loan[];
      }
    }

    return [];
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch all loans';
    throw new Error(message);
  }
}

/**
 * Verify SMS OTP for customer registration
 */
export async function verifyCustomerRegistrationSMSOTP(
  registrationNo: string,
  sMSOTP: string
): Promise<any> {
  try {
    const response = await api.post('/VerifyCustomerRegistrationSMSOTP', {
      registrationNo,
      sMSOTP,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to verify SMS OTP');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to verify SMS OTP';
    throw new Error(message);
  }
}

/**
 * Verify Email OTP for customer registration
 */
export async function verifyCustomerRegistrationEmailOTP(
  registrationNo: string,
  emailOTP: string
): Promise<any> {
  try {
    const response = await api.post('/VerifyCustomerRegistrationEmailOTP', {
      registrationNo,
      emailOTP,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to verify email OTP');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to verify email OTP';
    throw new Error(message);
  }
}

/**
 * Submit customer registration
 * This finalizes the registration with all customer data
 */
export async function submitCustomerRegistration(
  registrationNo: string
): Promise<any> {
  try {
    const response = await api.post('/SubmitCustomerRegistration', {
      registrationNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to submit customer registration');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to submit customer registration';
    throw new Error(message);
  }
}

/**
 * View customer registration details
 */
export async function viewCustomerRegistration(
  registrationNo: string
): Promise<any> {
  try {
    const response = await api.post('/ViewCustomerRegistration', {
      registrationNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to view customer registration');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to view customer registration';
    throw new Error(message);
  }
}

/**
 * Send SMS OTP for customer registration
 */
export async function sendCustomerRegistrationSMSOTP(
  registrationNo: string
): Promise<any> {
  try {
    const response = await api.post('/SendCustomerRegistrationSMSOTP', {
      registrationNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to send SMS OTP');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to send SMS OTP';
    throw new Error(message);
  }
}

/**
 * Send Email OTP for customer registration
 */
export async function sendCustomerRegistrationEmailOTP(
  registrationNo: string
): Promise<any> {
  try {
    const response = await api.post('/SendCustomerRegistrationEmailOTP', {
      registrationNo,
    });

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to send email OTP');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to send email OTP';
    throw new Error(message);
  }
}

/**
 * Get Agent App Version
 * Returns the latest app version and download URL from the server
 */
export interface AppVersionResponse {
  version: string;
  appURL: string;
}

export async function getAgentAppVersion(): Promise<AppVersionResponse> {
  try {
    const response = await api.post('/GetAgentAppVersion');

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to fetch app version');
    }

    const data = typeof response.data.data === 'string' 
      ? JSON.parse(response.data.data) 
      : response.data.data;

    return {
      version: data.version || '1.0.0',
      appURL: data.appURL || '',
    };
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to fetch app version';
    throw new Error(message);
  }
}


/* ------------------------------------------------------------------ */
/* Customer onboarding checks & registration fee STK push              */
/* ------------------------------------------------------------------ */

export interface OnboardingCheckResult {
  /** Whether the check passed (phone/NIN valid) or, for account check, whether an account exists */
  ok: boolean;
  message?: string;
  /** Name returned by the telco / NIRA, if any */
  name?: string;
  raw: any;
}

function parseServiceData(data: any): any {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  }
  return data;
}

/**
 * Interpret the many shapes BC may return as a boolean:
 * true / "true" / "Yes" / 1 / { status|valid|exists|success: ... }
 */
function readFlag(data: any, keys: string[], fallback: boolean): boolean {
  const toBool = (v: any): boolean | undefined => {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (['true', 'yes', '1', 'valid', 'success', 'exists'].includes(s)) return true;
      if (['false', 'no', '0', 'invalid', 'failed', 'not found'].includes(s)) return false;
    }
    return undefined;
  };

  const direct = toBool(data);
  if (direct !== undefined) return direct;

  if (data && typeof data === 'object') {
    for (const key of keys) {
      for (const k of [key, key.charAt(0).toUpperCase() + key.slice(1)]) {
        if (k in data) {
          const b = toBool(data[k]);
          if (b !== undefined) return b;
        }
      }
    }
  }
  return fallback;
}

function readName(data: any): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const name =
    data.name ?? data.Name ?? data.fullName ?? data.FullName ?? data.customerName ??
    data.registeredName ?? data.accountName ??
    [data.firstName ?? data.surname, data.otherNames ?? data.givenName].filter(Boolean).join(' ');
  return typeof name === 'string' && name.trim() ? name.trim() : undefined;
}

function readMessage(data: any): string | undefined {
  if (typeof data === 'string') {
    const s = data.trim();
    // A bare "true"/"false" is a flag, not a message
    return s && !['true', 'false', 'yes', 'no', '1', '0'].includes(s.toLowerCase()) ? s : undefined;
  }
  if (data && typeof data === 'object') {
    const m = data.message ?? data.Message ?? data.description ?? data.statusDescription;
    return typeof m === 'string' && m.trim() ? m.trim() : undefined;
  }
  return undefined;
}

async function postOnboarding(endpoint: string, body: Record<string, any>, fallbackError: string) {
  try {
    const response = await api.post(endpoint, body, { timeout: 60_000 });
    if (response.data.response === 'error') {
      throw new Error(response.data.message || fallbackError);
    }
    return parseServiceData(response.data.data);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || error.message || fallbackError);
  }
}

/**
 * Check whether a customer account already exists for this phone number.
 * `ok === true` means an account EXISTS.
 */
export async function checkCustomerAccountExists(phoneNo: string): Promise<OnboardingCheckResult> {
  // BC returns a boolean: true = an account exists, false = no account
  const data = await postOnboarding(
    '/CheckCustomerAccountExists',
    { phoneNo },
    'Failed to check customer account'
  );
  return {
    ok: readFlag(data, ['exists', 'accountExists', 'status', 'found'], false),
    message: readMessage(data),
    name: readName(data),
    raw: data,
  };
}

/**
 * Check whether this phone number is already in use in BC.
 * `ok === true` means the phone number EXISTS.
 */
export async function checkPhoneNoExists(phoneNo: string): Promise<OnboardingCheckResult> {
  const data = await postOnboarding('/CheckPhoneNoExists', { phoneNo }, 'Failed to check phone number');
  return {
    ok: readFlag(data, ['exists', 'status', 'found'], false),
    message: readMessage(data),
    raw: data,
  };
}

/** Telco KYC details returned by ValidatePhoneNo */
export interface PhoneKyc {
  phoneNumber: string;
  firstName: string;
  middleName: string;
  surname: string;
  /** First, middle and surname joined */
  fullName: string;
  /** e.g. "SUCCESSFUL" */
  status: string;
  /** e.g. "FOUND" */
  phoneStatus: string;
}

export interface PhoneValidationResult {
  ok: boolean;
  message?: string;
  kyc?: PhoneKyc;
  raw: any;
}

/**
 * Validate a phone number (telco KYC). No OTP is sent.
 * BC returns e.g.
 * { status: "SUCCESSFUL", phonenumber, surname, firstname, middlename, phone_status: "FOUND" }
 */
export async function validatePhoneNo(phoneNo: string): Promise<PhoneValidationResult> {
  const data = await postOnboarding('/ValidatePhoneNo', { phoneNo }, 'Failed to validate phone number');
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = data?.[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  if (!data || typeof data !== 'object') {
    return { ok: false, message: readMessage(data) || 'No details were found for this phone number.', raw: data };
  }

  const kyc: PhoneKyc = {
    phoneNumber: pick('phonenumber', 'phoneNumber', 'phoneNo') || phoneNo,
    firstName: pick('firstname', 'firstName', 'first_name'),
    middleName: pick('middlename', 'middleName', 'middle_name'),
    surname: pick('surname', 'lastname', 'lastName', 'last_name'),
    fullName: '',
    status: pick('status', 'Status'),
    phoneStatus: pick('phone_status', 'phoneStatus'),
  };
  kyc.fullName = [kyc.firstName, kyc.middleName, kyc.surname].filter(Boolean).join(' ');

  const statusOk = !kyc.status || /success/i.test(kyc.status);
  const phoneFound = !kyc.phoneStatus || /^found$/i.test(kyc.phoneStatus);
  const ok = statusOk && phoneFound && !!kyc.fullName;

  return {
    ok,
    message: ok
      ? undefined
      : readMessage(data) ||
        (!phoneFound
          ? `Phone number not found (${kyc.phoneStatus}).`
          : 'No registered name was found for this phone number.'),
    kyc,
    raw: data,
  };
}

/**
 * Validate a National Identification Number (NIRA).
 */
export async function validateNIN(nin: string): Promise<OnboardingCheckResult> {
  const data = await postOnboarding('/ValidateNIN', { nin }, 'Failed to validate NIN');
  return {
    ok: readFlag(data, ['valid', 'isValid', 'status', 'success'], true),
    message: readMessage(data),
    name: readName(data),
    raw: data,
  };
}

export interface StkPushResult {
  message: string;
  /** Present when BC returns a transaction ID that can be polled with checkMobileMoneyTransactionStatus */
  transactionUID?: string;
}

/** Pull a transaction ID out of whatever the STK push returned */
function readTransactionUID(data: any): string | undefined {
  if (data && typeof data === 'object') {
    const id =
      data.transactionUID ?? data.TransactionUID ?? data.transactionUid ?? data.transactionId ??
      data.TransactionId ?? data.uid ?? data.UID ?? data.reference ?? data.Reference;
    return id != null && String(id).trim() ? String(id).trim() : undefined;
  }
  // A bare token (GUID / reference) with no spaces is treated as the transaction ID
  if (typeof data === 'string' && /^[A-Za-z0-9{}_-]{8,64}$/.test(data.trim())) {
    return data.trim();
  }
  return undefined;
}

/**
 * Send Airtel Money or MTN MoMo STK push to collect the customer registration fee.
 * BC determines the fee amount from the registration.
 */
export async function sendRegistrationFeeStkPush(
  provider: StkProvider,
  registrationNo: string,
  phoneNo: string
): Promise<StkPushResult> {
  const endpoint =
    provider === 'airtel'
      ? '/CustomerRegistrationAirtelMoneySTKPush'
      : '/CustomerRegistrationMTNMoMoSTKPush';
  const providerLabel = provider === 'airtel' ? 'Airtel Money' : 'MTN MoMo';

  try {
    // TEMP (testing): log the STK push request/response. Remove when done.
    console.log(`[RegistrationFeeSTK] ${endpoint} REQUEST:`, JSON.stringify({ registrationNo, phoneNo }));
    const response = await api.post(endpoint, { registrationNo, phoneNo }, { timeout: 90_000 });
    console.log(`[RegistrationFeeSTK] ${endpoint} RESPONSE:`, JSON.stringify(response.data));
    if (response.data.response === 'error') {
      throw new Error(response.data.message || `Failed to send ${providerLabel} STK push`);
    }
    const data = parseServiceData(response.data.data);
    const transactionUID = readTransactionUID(data);
    console.log('[RegistrationFeeSTK] transactionUID extracted:', transactionUID ?? '(none, status polling will NOT run)');
    const fallback = `${providerLabel} STK push sent. Ask the customer to approve the registration fee payment on their phone.`;
    return {
      // If BC only returned an ID, show a friendly message instead of the raw ID
      message: transactionUID && data === transactionUID ? fallback : getStkResultMessage(data, fallback),
      transactionUID,
    };
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || error.message || `Failed to send ${providerLabel} STK push`
    );
  }
}

/**
 * Send Airtel Money or MTN MoMo prompt for a current/savings account deposit.
 */
export async function sendSavingsDepositStkPush(
  provider: StkProvider,
  customerAccountNo: string,
  phoneNo: string,
  depositAmount: number
): Promise<StkPushResult> {
  const endpoint =
    provider === 'airtel' ? '/CurrentSavingAccountAirtelDeposit' : '/CurrentSavingAccountMTNDeposit';
  const providerLabel = provider === 'airtel' ? 'Airtel Money' : 'MTN MoMo';

  try {
    const response = await api.post(
      endpoint,
      { customerAccountNo, phoneNo, depositAmount },
      { timeout: 90_000 }
    );
    if (response.data.response === 'error') {
      throw new Error(response.data.message || `Failed to send ${providerLabel} deposit prompt`);
    }
    const data = parseServiceData(response.data.data);
    const transactionUID = readTransactionUID(data);
    const fallback = `${providerLabel} prompt sent. Ask the customer to enter their PIN to complete the deposit.`;
    return {
      message: transactionUID && data === transactionUID ? fallback : getStkResultMessage(data, fallback),
      transactionUID,
    };
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || error.message || `Failed to send ${providerLabel} deposit prompt`
    );
  }
}

/**
 * List of registration fee payments recorded in BC for a registration.
 * Display only: payment confirmation uses CheckMobileMoneyTransactionStatus.
 */
export async function getCustomerRegistrationPayments(registrationNo: string): Promise<any[]> {
  const data = await postOnboarding(
    '/GetCustomerRegistrationPayments',
    { registrationNo },
    'Failed to get registration payments'
  );
  // TEMP (testing): log the raw response so the fields can be confirmed. Remove when done.
  console.log('[GetCustomerRegistrationPayments]', registrationNo, '->', JSON.stringify(data));

  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const list = Object.values(data).find(Array.isArray);
    return Array.isArray(list) ? list : [data];
  }
  return [];
}

export type MobileMoneyStatus = 'success' | 'failed' | 'pending';

export interface MobileMoneyStatusResult {
  status: MobileMoneyStatus;
  message?: string;
  raw: any;
}

/**
 * Check the status of a mobile money (STK push) transaction.
 */
export async function checkMobileMoneyTransactionStatus(
  transactionUID: string
): Promise<MobileMoneyStatusResult> {
  // TEMP (testing): log exactly what is sent and the full response. Remove when done.
  const body = { transactionUID };
  console.log('[CheckMobileMoneyTransactionStatus] SENT:', JSON.stringify(body));
  let data: any;
  try {
    const response = await api.post('/CheckMobileMoneyTransactionStatus', body, { timeout: 60_000 });
    console.log('[CheckMobileMoneyTransactionStatus] RECEIVED (HTTP ' + response.status + '):', JSON.stringify(response.data));
    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to check transaction status');
    }
    data = parseServiceData(response.data.data);
  } catch (error: any) {
    console.log(
      '[CheckMobileMoneyTransactionStatus] ERROR:',
      error.message,
      error.response ? JSON.stringify(error.response.data) : ''
    );
    throw new Error(error.response?.data?.message || error.message || 'Failed to check transaction status');
  }

  const statusText = (
    typeof data === 'string'
      ? data
      : String(data?.status ?? data?.Status ?? data?.transactionStatus ?? data?.TransactionStatus ?? '')
  ).toLowerCase();

  let status: MobileMoneyStatus = 'pending';
  if (/unsuccess|not paid|fail|cancel|reject|declin|expire|insufficient|error/.test(statusText)) {
    status = 'failed';
  } else if (/success|complete|paid|approved/.test(statusText)) {
    status = 'success';
  } else if (data && typeof data === 'object') {
    // BC returns { success: true, transactionId: "…" } once the payment has completed
    const successFlag = data.success ?? data.Success;
    if (successFlag === true || String(successFlag).toLowerCase() === 'true') {
      status = 'success';
    } else if (successFlag === false || String(successFlag).toLowerCase() === 'false') {
      // success:false only counts as failed when BC says why; otherwise keep waiting
      const reason = String(data.message ?? data.Message ?? data.error ?? '').toLowerCase();
      if (/unsuccess|not paid|fail|cancel|reject|declin|expire|insufficient|error/.test(reason)) {
        status = 'failed';
      }
    }
  }

  console.log('[CheckMobileMoneyTransactionStatus] INTERPRETED:', status);
  return { status, message: readMessage(data), raw: data };
}

/* ------------------------------------------------------------------ */
/* Agent location / cash collection setting                            */
/* ------------------------------------------------------------------ */

export interface AgentLocation {
  locationCode?: string;
  locationName?: string;
  /** true = cash deposits are NOT allowed (mobile money only) */
  cashlessDeposit: boolean;
  /** true = cash loan collections are NOT allowed */
  cashlessLoanCollection: boolean;
  /** true = cash registration fees are NOT allowed */
  cashlessRegistration: boolean;
  raw: any;
}

/** Accepts true/false, "true"/"false", "Yes"/"No", 1/0 */
function toBoolean(v: any): boolean | undefined {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (['true', 'yes', '1'].includes(s)) return true;
    if (['false', 'no', '0'].includes(s)) return false;
  }
  return undefined;
}

/**
 * Agent location and cashless settings, e.g.
 * { locationCode, locationName, cashlessAgentDeposit, cashlessAgentRegistration, cashlessAgentLoanCollection }
 */
export async function getAgentLocation(agentId: string): Promise<AgentLocation> {
  const data = await postOnboarding('/GetAgentLocation', { agentId }, 'Failed to get agent location');
  const record = Array.isArray(data) ? data[0] : data;
  const flag = (key: string) => toBoolean(record?.[key]) ?? false; // missing = cash allowed

  return {
    locationCode: record?.locationCode,
    locationName: record?.locationName,
    cashlessDeposit: flag('cashlessAgentDeposit'),
    cashlessLoanCollection: flag('cashlessAgentLoanCollection'),
    cashlessRegistration: flag('cashlessAgentRegistration'),
    raw: data,
  };
}
