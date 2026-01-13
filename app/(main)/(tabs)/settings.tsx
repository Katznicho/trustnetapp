import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import api from '@/services/api';
import { getAgentAppVersion } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';
import { areVersionsEqual, getAppVersion } from '@/utils/version';

export default function SettingsScreen() {
  const agent = useSessionStore((state) => state.agent);
  const signOut = useSessionStore((state) => state.signOut);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [appVersion, setAppVersion] = useState<string>(getAppVersion());
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [appURL, setAppURL] = useState<string | null>(null);
  const [isCheckingVersion, setIsCheckingVersion] = useState(false);

  const handleProfilePress = async () => {
    setShowProfileModal(true);
    if (agent?.id) {
      await loadProfileData();
    }
  };

  const loadProfileData = async () => {
    if (!agent?.id) return;
    
    try {
      setIsLoadingProfile(true);
      const response = await api.post('/GetUserProfileData', {
        userID: agent.id,
      });

      if (response.data.response === 'error') {
        throw new Error(response.data.message || 'Failed to load profile');
      }

      const data = typeof response.data.data === 'string' 
        ? JSON.parse(response.data.data) 
        : response.data.data;
      
      setProfileData(data);
    } catch (error: any) {
      // If API fails, use basic agent data
      setProfileData({
        id: agent.id,
        name: agent.name,
        username: agent.username,
      });
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const checkAppVersion = async () => {
    try {
      setIsCheckingVersion(true);
      const versionData = await getAgentAppVersion();
      setLatestVersion(versionData.version);
      setAppURL(versionData.appURL);
    } catch (error: any) {
      // Silently fail - version check is optional
      console.log('Failed to check app version:', error.message);
    } finally {
      setIsCheckingVersion(false);
    }
  };

  // Check for app version on mount
  React.useEffect(() => {
    checkAppVersion();
  }, []);

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await signOut();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Pressable
        style={({ pressed }) => [
          styles.profileSection,
          pressed && styles.profileSectionPressed,
        ]}
        onPress={handleProfilePress}
      >
        <View style={styles.profileAvatar}>
          <Ionicons name="person" size={32} color={Colors.primary} />
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{agent?.name || 'Agent'}</Text>
          <Text style={styles.profileUsername}>@{agent?.username || 'username'}</Text>
          <Text style={styles.profileId}>ID: {agent?.id || 'N/A'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
      </Pressable>

      <View style={styles.section}>
        <Pressable
          style={({ pressed }) => [
            styles.signOutButton,
            pressed && styles.signOutButtonPressed,
          ]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={20} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Trustnet Agent</Text>
        <View style={styles.versionContainer}>
          <Text style={styles.footerVersion}>Version {appVersion}</Text>
          {isCheckingVersion ? (
            <ActivityIndicator size="small" color={Colors.textSecondary} style={styles.versionLoader} />
          ) : latestVersion ? (
            areVersionsEqual(latestVersion, appVersion) ? (
              <Text style={styles.upToDateText}>✓ Up to date</Text>
            ) : (
              <Pressable
                style={styles.updateButton}
                onPress={() => {
                  if (appURL) {
                    Alert.alert(
                      'Update Available',
                      `A new version (${latestVersion}) is available. Would you like to download it?`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Download',
                          onPress: () => {
                            if (appURL) {
                              Linking.openURL(appURL).catch((err) => {
                                Alert.alert('Error', 'Unable to open download link');
                              });
                            }
                          },
                        },
                      ]
                    );
                  }
                }}
              >
                <Text style={styles.updateButtonText}>Update Available ({latestVersion})</Text>
              </Pressable>
            )
          ) : null}
        </View>
      </View>

      {/* Profile Details Modal */}
      <Modal
        visible={showProfileModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Profile Details</Text>
            <Pressable
              style={styles.modalCloseButton}
              onPress={() => setShowProfileModal(false)}
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {isLoadingProfile ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.loadingText}>Loading profile...</Text>
              </View>
            ) : (
              <View style={styles.profileDetails}>
                {/* Profile Avatar */}
                <View style={styles.profileDetailsAvatar}>
                  <Ionicons name="person" size={48} color={Colors.primary} />
                </View>

                {/* Profile Information */}
                <View style={styles.detailsCard}>
                  <Text style={styles.detailsSectionTitle}>Personal Information</Text>
                  
                  {profileData?.name && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="person-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Name</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.name}</Text>
                    </View>
                  )}

                  {profileData?.username && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="at-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Username</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.username}</Text>
                    </View>
                  )}

                  {profileData?.id && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="id-card-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Agent ID</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.id}</Text>
                    </View>
                  )}

                  {profileData?.email && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="mail-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Email</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.email}</Text>
                    </View>
                  )}

                  {profileData?.phoneNumber && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="call-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Phone Number</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.phoneNumber}</Text>
                    </View>
                  )}

                  {profileData?.phoneNo && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="call-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Phone Number</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.phoneNo}</Text>
                    </View>
                  )}

                  {profileData?.address && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="location-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Address</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.address}</Text>
                    </View>
                  )}

                  {profileData?.department && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="business-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Department</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.department}</Text>
                    </View>
                  )}

                  {profileData?.position && (
                    <View style={styles.detailRow}>
                      <View style={styles.detailLabelContainer}>
                        <Ionicons name="briefcase-outline" size={18} color={Colors.textSecondary} />
                        <Text style={styles.detailLabel}>Position</Text>
                      </View>
                      <Text style={styles.detailValue}>{profileData.position}</Text>
                    </View>
                  )}

                  {/* Show any other fields from the profile data */}
                  {profileData && Object.keys(profileData).map((key) => {
                    // Skip already displayed fields
                    if (['name', 'username', 'id', 'email', 'phoneNumber', 'phoneNo', 'address', 'department', 'position'].includes(key)) {
                      return null;
                    }
                    
                    // Skip password-related fields
                    if (key.toLowerCase().includes('password')) {
                      return null;
                    }
                    
                    // Skip base64 image fields
                    if (key.toLowerCase().includes('image') || 
                        key.toLowerCase().includes('photo') || 
                        key.toLowerCase().includes('picture') ||
                        key.toLowerCase().includes('avatar')) {
                      return null;
                    }
                    
                    const value = profileData[key];
                    if (value === null || value === undefined || value === '') {
                      return null;
                    }
                    
                    // Skip if value looks like base64 image data
                    if (typeof value === 'string' && value.length > 100 && /^[A-Za-z0-9+/=]+$/.test(value)) {
                      // Check if it's likely a base64 image (starts with common image base64 prefixes)
                      if (value.startsWith('/9j/') || // JPEG
                          value.startsWith('iVBORw0KGgo') || // PNG
                          value.startsWith('R0lGODlh') || // GIF
                          value.startsWith('UklGR')) { // WebP
                        return null;
                      }
                    }

                    return (
                      <View key={key} style={styles.detailRow}>
                        <View style={styles.detailLabelContainer}>
                          <Ionicons name="information-circle-outline" size={18} color={Colors.textSecondary} />
                          <Text style={styles.detailLabel}>{key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1')}</Text>
                        </View>
                        <Text style={styles.detailValue}>{String(value)}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: 16,
  },
  profileSectionPressed: {
    opacity: 0.7,
    backgroundColor: Colors.background,
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  profileUsername: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  profileId: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
    gap: 12,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.errorLight,
  },
  signOutButtonPressed: {
    opacity: 0.7,
    backgroundColor: Colors.errorLight,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.error,
  },
  footer: {
    padding: 32,
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  footerVersion: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.primary,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  profileDetails: {
    padding: 20,
    gap: 24,
  },
  profileDetailsAvatar: {
    alignSelf: 'center',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  detailsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 16,
  },
  detailsSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 8,
  },
  detailRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: 8,
  },
  detailLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.textPrimary,
    paddingLeft: 26,
  },
  versionContainer: {
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  updateButton: {
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: Colors.secondary,
  },
  updateButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textInverse,
  },
  versionLoader: {
    marginTop: 4,
  },
  upToDateText: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.secondary,
    marginTop: 4,
  },
});

