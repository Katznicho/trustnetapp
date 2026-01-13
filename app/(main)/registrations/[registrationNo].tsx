import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { getSubmittedRegistrations, Registration } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';

export default function RegistrationDetailsScreen() {
  const params = useLocalSearchParams<{ registrationNo: string | string[] }>();
  const insets = useSafeAreaInsets();
  const agent = useSessionStore((state) => state.agent);
  const agentId = agent?.id ?? '';

  const registrationNo = Array.isArray(params.registrationNo) 
    ? params.registrationNo[0] 
    : params.registrationNo;

  const [registration, setRegistration] = useState<Registration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (registrationNo) {
      loadRegistration();
    }
  }, [registrationNo, agentId]);

  const loadRegistration = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getSubmittedRegistrations(agentId);
      
      
      const found = data.find((reg) => reg.registrationNo === registrationNo);
      
      if (found) {
        setRegistration(found);
      } else {
        setError('Registration not found');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load registration details');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading registration details...</Text>
      </View>
    );
  }

  if (error || !registration) {
    return (
      <View style={[styles.errorContainer, { paddingTop: Math.max(insets.top, 20) }]}>
        <Ionicons name="alert-circle-outline" size={64} color={Colors.error} />
        <Text style={styles.errorTitle}>Registration Not Found</Text>
        <Text style={styles.errorText}>{error || 'Unable to load registration details'}</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const hasPhoto = registration.customer_photo && 
                   typeof registration.customer_photo === 'string' && 
                   registration.customer_photo.trim().length > 0;

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 8, 20) }]}
    >
      {/* Customer Photo */}
      {hasPhoto && (
        <View style={styles.photoContainer}>
          <Image
            source={{ 
              uri: `data:image/jpeg;base64,${registration.customer_photo}` 
            }}
            style={styles.customerPhoto}
            resizeMode="cover"
          />
        </View>
      )}

      {/* Personal Information */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Personal Information</Text>
        
        {registration.registrationNo && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Registration Number</Text>
            <Text style={styles.value}>{registration.registrationNo}</Text>
          </View>
        )}

        {registration.customerName && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Customer Name</Text>
            <Text style={styles.value}>{registration.customerName}</Text>
          </View>
        )}

        {registration.phoneNo && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Phone Number</Text>
            <Text style={styles.value}>{registration.phoneNo}</Text>
          </View>
        )}

        {registration.email && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value}>{registration.email}</Text>
          </View>
        )}

        {registration.gender && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Gender</Text>
            <Text style={styles.value}>{registration.gender}</Text>
          </View>
        )}

        {registration.customerType && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Customer Type</Text>
            <Text style={styles.value}>{registration.customerType}</Text>
          </View>
        )}
      </View>

      {/* Address Information */}
      {(registration.address || registration.address2 || registration.city) && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Address Information</Text>
          
          {registration.address && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Address</Text>
              <Text style={styles.value}>{registration.address}</Text>
            </View>
          )}

          {registration.address2 && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Address 2</Text>
              <Text style={styles.value}>{registration.address2}</Text>
            </View>
          )}

          {registration.city && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>City</Text>
              <Text style={styles.value}>{registration.city}</Text>
            </View>
          )}
        </View>
      )}

      {/* Identification Information */}
      {(registration.identificationType || registration.identificationNo) && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Identification</Text>
          
          {registration.identificationType && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Identification Type</Text>
              <Text style={styles.value}>{registration.identificationType}</Text>
            </View>
          )}

          {registration.identificationNo && (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Identification Number</Text>
              <Text style={styles.value}>{registration.identificationNo}</Text>
            </View>
          )}
        </View>
      )}

      {/* Additional Fields */}
      {Object.keys(registration).some((key) => {
        const excludedKeys = [
          'registrationNo',
          'customerName',
          'phoneNo',
          'email',
          'address',
          'address2',
          'city',
          'gender',
          'customerType',
          'identificationType',
          'identificationNo',
          'customer_photo',
          'status',
          'submittedDate',
          'approvedDate',
        ];
        return !excludedKeys.includes(key) && (registration as any)[key] !== null && 
               (registration as any)[key] !== undefined && 
               (registration as any)[key] !== '';
      }) && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Additional Information</Text>
          {Object.keys(registration).map((key) => {
            const excludedKeys = [
              'registrationNo',
              'customerName',
              'phoneNo',
              'email',
              'address',
              'address2',
              'city',
              'gender',
              'customerType',
              'identificationType',
              'identificationNo',
              'customer_photo',
              'status',
              'submittedDate',
              'approvedDate',
            ];
            if (excludedKeys.includes(key)) return null;
            
            const value = (registration as any)[key];
            if (value === null || value === undefined || value === '') return null;
            
            return (
              <View key={key} style={styles.infoRow}>
                <Text style={styles.label}>{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</Text>
                <Text style={styles.value}>
                  {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Status Information */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Status Information</Text>
        
        {registration.status && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Status</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>{registration.status}</Text>
            </View>
          </View>
        )}

        {registration.submittedDate && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Submitted Date</Text>
            <Text style={styles.value}>{formatDate(registration.submittedDate)}</Text>
          </View>
        )}

        {registration.approvedDate && (
          <View style={styles.infoRow}>
            <Text style={styles.label}>Approved Date</Text>
            <Text style={styles.value}>{formatDate(registration.approvedDate)}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: Colors.background,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.error,
  },
  errorText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  backButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  backButtonText: {
    color: Colors.textInverse,
    fontSize: 14,
    fontWeight: '600',
  },
  photoContainer: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  customerPhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  card: {
    marginHorizontal: 20,
    marginTop: 8,
    padding: 20,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 16,
  },
  infoRow: {
    marginBottom: 16,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.infoLight,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondary,
    textTransform: 'uppercase',
  },
});

