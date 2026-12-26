import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { submitCustomerRegistration, viewCustomerRegistration } from '@/services/customers';
import { useClientsStore } from '@/store/clientsStore';

export default function RegisterSuccessScreen() {
  const params = useLocalSearchParams<{
    registrationNo: string;
    name: string;
    phoneNumber: string;
    email?: string;
    address?: string;
    nationalId?: string;
    idType?: string;
    idFrontImage?: string;
    idBackImage?: string;
    agentId?: string;
  }>();

  const fetchClients = useClientsStore((state) => state.fetchClients);
  const [isSubmitting, setIsSubmitting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Submit final registration on mount
    handleSubmitRegistration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmitRegistration = async () => {
    if (!params.registrationNo) {
      setError('Registration number is missing');
      setIsSubmitting(false);
      return;
    }

    try {
      // Step 4: Submit customer registration (finalizes the registration)
      await submitCustomerRegistration(params.registrationNo);

      // Step 5: View customer registration to confirm it was submitted
      try {
        await viewCustomerRegistration(params.registrationNo);
      } catch (viewError) {
        // Non-critical
      }

      // Refresh clients list
      if (params.agentId) {
        await fetchClients(params.agentId).catch(() => {});
      }

      setIsSubmitting(false);
    } catch (err: any) {
      setError(err.message || 'Failed to complete registration');
      setIsSubmitting(false);
      Alert.alert(
        'Registration Error',
        err.message || 'Failed to complete registration. Please try again.',
        [
          {
            text: 'Retry',
            onPress: handleSubmitRegistration,
          },
          {
            text: 'Go to Clients',
            onPress: () => router.replace('/(main)/(tabs)/clients'),
            style: 'cancel',
          },
        ]
      );
    }
  };

  const handleContinue = () => {
    router.replace('/(main)/(tabs)/clients');
  };

  // The registration is submitted; the fee is paid from Submitted registrations
  const goToSubmitted = () => {
    router.replace('/(main)/registrations/submitted');
  };

  const payFeeNow = () => {
    router.replace({
      pathname: '/(main)/clients/registration-fee',
      params: {
        registrationNo: params.registrationNo,
        name: params.name,
        phoneNumber: params.phoneNumber,
      },
    });
  };

  if (isSubmitting) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.title}>Submitting Registration...</Text>
          <Text style={styles.subtitle}>
            {`Please wait while we submit ${params.name}'s registration.`}
          </Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name="close-circle" size={80} color={Colors.error} />
          </View>
          <Text style={styles.title}>Registration Error</Text>
          <Text style={styles.subtitle}>{error}</Text>
        </View>
        <Pressable style={styles.button} onPress={handleContinue}>
          <Text style={styles.buttonText}>Go to Clients</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="checkmark-circle" size={80} color={Colors.success} />
        </View>
        <Text style={styles.title}>Registration Submitted</Text>
        <Text style={styles.subtitle}>
          {`${params.name}'s registration (${params.registrationNo}) has been submitted. Collect the registration fee to complete it, now or later from Submitted registrations.`}
        </Text>
        <Text style={styles.phoneText}>Phone: {params.phoneNumber}</Text>
      </View>

      <View style={styles.actions}>
        <Pressable style={[styles.button, { marginBottom: 0 }]} onPress={payFeeNow}>
          <Text style={styles.buttonText}>Pay registration fee now</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.secondaryButton]} onPress={goToSubmitted}>
          <Text style={[styles.buttonText, styles.secondaryButtonText]}>Go to submitted registrations</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 100,
  },
  content: {
    alignItems: 'center',
    gap: 16,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0A2351',
    textAlign: 'center',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#4A5568',
    textAlign: 'center',
    lineHeight: 24,
  },
  phoneText: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  button: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#0A2351',
    marginBottom: 32,
  },
  actions: {
    gap: 12,
    marginBottom: 32,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#0A2351',
    marginBottom: 0,
  },
  secondaryButtonText: {
    color: '#0A2351',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});

