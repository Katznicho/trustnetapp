import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Linking } from 'react-native';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { getAppVersion } from '@/utils/version';

interface UpdateRequiredScreenProps {
  latestVersion: string;
  appURL: string;
}

export function UpdateRequiredScreen({ latestVersion, appURL }: UpdateRequiredScreenProps) {
  const currentVersion = getAppVersion();

  const handleUpdate = () => {
    if (appURL) {
      Linking.openURL(appURL).catch((err) => {
        Alert.alert('Error', 'Unable to open download link. Please try again later.');
      });
    } else {
      Alert.alert('Error', 'Download link not available. Please contact support.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.logoContainer}>
            <Image
              source={require('@/assets/icons/web/icon-512.png')}
              style={styles.logo}
              contentFit="contain"
            />
          </View>
          
          <View style={styles.iconContainer}>
            <Ionicons name="cloud-download-outline" size={64} color={Colors.secondary} />
          </View>

          <Text style={styles.title}>Update Required</Text>
          <Text style={styles.subtitle}>
            A new version of the app is available and required to continue.
          </Text>

          <View style={styles.versionInfo}>
            <View style={styles.versionRow}>
              <Text style={styles.versionLabel}>Current Version:</Text>
              <Text style={styles.versionValue}>{currentVersion}</Text>
            </View>
            <View style={styles.versionRow}>
              <Text style={styles.versionLabel}>Latest Version:</Text>
              <Text style={[styles.versionValue, styles.latestVersion]}>{latestVersion}</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.updateButton,
              pressed && styles.updateButtonPressed,
            ]}
            onPress={handleUpdate}
          >
            <Ionicons name="download" size={20} color={Colors.textInverse} />
            <Text style={styles.updateButtonText}>Download Update</Text>
          </Pressable>

          <Text style={styles.note}>
            Please download and install the latest version to continue using the app.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  card: {
    padding: 32,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    gap: 20,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  logo: {
    width: 100,
    height: 54,
  },
  iconContainer: {
    marginVertical: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  versionInfo: {
    width: '100%',
    gap: 12,
    padding: 16,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  versionLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  versionValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  latestVersion: {
    color: Colors.secondary,
  },
  updateButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: Colors.secondary,
    marginTop: 8,
  },
  updateButtonPressed: {
    opacity: 0.85,
  },
  updateButtonText: {
    color: Colors.textInverse,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  note: {
    fontSize: 12,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
});

