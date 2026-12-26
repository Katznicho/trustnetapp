import { Stack } from 'expo-router';

export default function MainLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="clients/create"
        options={{
          title: 'Add Client',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="clients/[id]"
        options={{
          title: 'Client Details',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="loans/[id]"
        options={{
          title: 'Loan Details',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="loans/due-today"
        options={{
          title: 'Loans Due Today',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="loans/collections-due"
        options={{
          title: 'Collections Due',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="loans/overdue"
        options={{
          title: 'My Overdue Loans',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="payments/record"
        options={{
          title: 'Record Payment',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="payments/record-deposit"
        options={{
          title: 'Record Deposit',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="payments/record-repayment"
        options={{
          title: 'Record Repayment',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="payments/record-loan-repayment"
        options={{
          title: 'Record Loan Repayment',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="payments/transactions"
        options={{
          title: 'All Transactions',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="clients/verify-phone"
        options={{
          title: 'Verify Phone',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="clients/registration-fee"
        options={{
          title: 'Registration Fee',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="clients/register-success"
        options={{
          title: 'Registration Success',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="clients/[id]/wallet/[type]"
        options={{
          title: 'Wallet Statement',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="registrations/submitted"
        options={{
          title: 'Submitted Registrations',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="registrations/approved"
        options={{
          title: 'Approved Registrations',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="registrations/[registrationNo]"
        options={{
          title: 'Registration Details',
          headerBackTitle: '',
        }}
      />
      <Stack.Screen
        name="account/change-password"
        options={{
          title: 'Change Password',
          headerBackTitle: '',
        }}
      />
    </Stack>
  );
}

