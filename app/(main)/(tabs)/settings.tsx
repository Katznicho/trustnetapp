import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProfileView } from '@/components/profile-view';
import { Colors } from '@/constants/colors';
import { getAgentAppVersion } from '@/services/customers';
import { useProfileStore } from '@/store/profileStore';
import { useSessionStore } from '@/store/sessionStore';
import { areVersionsEqual, getAppVersion } from '@/utils/version';

export default function SettingsScreen() {
  const agent = useSessionStore((state) => state.agent);
  const signOut = useSessionStore((state) => state.signOut);
  const profileData = useProfileStore((state) => state.profile);
  const isLoadingProfile = useProfileStore((state) => state.isLoading);
  const profileError = useProfileStore((state) => state.error);
  const fetchProfile = useProfileStore((state) => state.fetchProfile);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const appVersion = getAppVersion();
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [appURL, setAppURL] = useState<string | null>(null);
  const [isCheckingVersion, setIsCheckingVersion] = useState(false);

  const loadProfileData = useCallback(
    (force = false) => fetchProfile(agent?.id ?? '', { force }),
    [agent?.id, fetchProfile],
  );

  const checkAppVersion = useCallback(async () => {
    try {
      setIsCheckingVersion(true);
      const versionData = await getAgentAppVersion();
      setLatestVersion(versionData.version);
      setAppURL(versionData.appURL);
    } catch (error: any) {
      // Version check is optional
    } finally {
      setIsCheckingVersion(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
    checkAppVersion();
  }, [loadProfileData, checkAppVersion]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([loadProfileData(true), checkAppVersion()]);
    setIsRefreshing(false);
  };

  const handleUpdate = () => {
    if (!appURL) return;
    Alert.alert('Update Available', `Version ${latestVersion} is available. Would you like to download it?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Download',
        onPress: () => {
          Linking.openURL(appURL).catch(() => Alert.alert('Error', 'Unable to open download link'));
        },
      },
    ]);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const updateAvailable = !!latestVersion && !areVersionsEqual(latestVersion, appVersion);

  return (
    <>
      <StatusBar style="light" />
      <ProfileView
        agent={agent}
        profileData={profileData}
        isLoading={isLoadingProfile}
        error={profileError}
        onRetry={() => loadProfileData(true)}
        title="Settings"
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
      >
        {/* Security */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.card}>
            <Pressable
              onPress={() => router.push('/(main)/account/change-password')}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowIcon}>
                <Ionicons name="key-outline" size={18} color={Colors.secondary} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowValue}>Change Password</Text>
                <Text style={styles.rowLabel}>Update the password you use to sign in</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </Pressable>
          </View>
        </View>

        {/* App */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App</Text>
          <View style={styles.card}>
            <Pressable
              disabled={!updateAvailable}
              onPress={handleUpdate}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.rowIcon}>
                <Ionicons name="phone-portrait-outline" size={18} color={Colors.secondary} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Version</Text>
                <Text style={styles.rowValue}>{appVersion}</Text>
              </View>
              {isCheckingVersion ? (
                <ActivityIndicator size="small" color={Colors.textTertiary} />
              ) : updateAvailable ? (
                <View style={styles.updatePill}>
                  <Text style={styles.updatePillText}>Update to {latestVersion}</Text>
                </View>
              ) : latestVersion ? (
                <View style={styles.upToDate}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.upToDateText}>Up to date</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Sign out */}
        <Pressable
          style={({ pressed }) => [styles.signOutButton, pressed && styles.signOutButtonPressed]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={20} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>

        <Text style={styles.footer}>Trustnet Agent · v{appVersion}</Text>
      </ProfileView>
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowPressed: {
    backgroundColor: Colors.background,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  rowValue: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  updatePill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.secondary,
  },
  updatePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textInverse,
  },
  upToDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upToDateText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.success,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.errorLight,
  },
  signOutButtonPressed: {
    backgroundColor: Colors.errorLight,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.error,
  },
  footer: {
    fontSize: 12,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: 4,
  },
});
