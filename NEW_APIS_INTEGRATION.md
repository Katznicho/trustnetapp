# New APIs Integration

## ✅ Completed Integration

All 5 new APIs have been integrated into the frontend:

### 1. **GetLoanCustomers**
- **API Function**: `getLoanCustomers(agentId: string)`
- **Returns**: `Customer[]`
- **Store**: Uses existing `useClientsStore` (same as regular customers)
- **Location**: `src/services/customers.ts`

### 2. **GetCurrentSavingsCustomers**
- **API Function**: `getCurrentSavingsCustomers(agentId: string)`
- **Returns**: `SavingsCustomer[]`
- **Store**: `useSavingsStore` (new)
- **Location**: 
  - Service: `src/services/customers.ts`
  - Store: `src/store/savingsStore.ts`

### 3. **GetAgentCustomers** (Already existed)
- Already integrated and working

### 4. **GetAgentLoans**
- **API Function**: `getAgentLoans(agentId: string)`
- **Returns**: `Loan[]`
- **Store**: `useLoansStore` (new)
- **Location**: 
  - Service: `src/services/customers.ts`
  - Store: `src/store/loansStore.ts`

### 5. **LoanCollectionsDue**
- **API Function**: `getLoanCollectionsDue(agentId: string)`
- **Returns**: `CollectionDue[]`
- **Store**: `useCollectionsStore` (new)
- **Location**: 
  - Service: `src/services/customers.ts`
  - Store: `src/store/collectionsStore.ts`

## 📦 New Types Added

### Loan
```typescript
{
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
}
```

### SavingsCustomer
```typescript
{
  id?: string;
  customerId?: string;
  customerNo?: string;
  customerName?: string;
  phoneNo?: string;
  phoneNumber?: string;
  savingsBalance?: number;
  accountType?: string;
}
```

### CollectionDue
```typescript
{
  id?: string;
  customerId?: string;
  customerNo?: string;
  customerName?: string;
  loanId?: string;
  loanProduct?: string;
  dueAmount?: number;
  dueDate?: string;
  daysOverdue?: number;
}
```

## 🎯 How to Use

### Example: Fetch Loans

```typescript
import { useLoansStore } from '@/store/loansStore';
import { useSessionStore } from '@/store/sessionStore';

function MyComponent() {
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';
  const loans = useLoansStore((state) => state.loans);
  const isLoading = useLoansStore((state) => state.isLoading);
  const fetchLoans = useLoansStore((state) => state.fetchLoans);

  useEffect(() => {
    if (agentId) {
      fetchLoans(agentId);
    }
  }, [agentId]);

  // Use loans data...
}
```

### Example: Fetch Savings Customers

```typescript
import { useSavingsStore } from '@/store/savingsStore';

function MyComponent() {
  const agentId = useSessionStore((state) => state.agent?.id ?? '');
  const savingsCustomers = useSavingsStore((state) => state.customers);
  const fetchSavingsCustomers = useSavingsStore((state) => state.fetchSavingsCustomers);

  useEffect(() => {
    if (agentId) {
      fetchSavingsCustomers(agentId);
    }
  }, [agentId]);
}
```

### Example: Fetch Collections Due

```typescript
import { useCollectionsStore } from '@/store/collectionsStore';

function MyComponent() {
  const agentId = useSessionStore((state) => state.agent?.id ?? '');
  const collections = useCollectionsStore((state) => state.collections);
  const fetchCollectionsDue = useCollectionsStore((state) => state.fetchCollectionsDue);

  useEffect(() => {
    if (agentId) {
      fetchCollectionsDue(agentId);
    }
  }, [agentId]);
}
```

### Example: Fetch Loan Customers

```typescript
import { getLoanCustomers } from '@/services/customers';

// Direct API call (or add to store if needed)
const loanCustomers = await getLoanCustomers(agentId);
```

## 📊 Store Structure

All stores follow the same pattern:
- `data` - Array of items
- `isLoading` - Loading state
- `error` - Error message
- `fetchData(agentId)` - Fetch function
- `clearError()` - Clear error function

## 🔄 Next Steps (Optional)

1. **Update Dashboard** - Show loans count, collections due, savings summary
2. **Create Loans Screen** - List all loans with details
3. **Create Savings Screen** - List savings customers
4. **Create Collections Screen** - Show overdue collections
5. **Add to Navigation** - Add new tabs/screens to the app

## 📝 Notes

- All stores use AsyncStorage for persistence
- All API functions handle the same response format (string JSON or object)
- All functions handle array-like objects with numeric keys
- Error handling is consistent across all APIs

