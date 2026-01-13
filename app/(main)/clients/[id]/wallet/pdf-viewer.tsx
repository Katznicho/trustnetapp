import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { Colors } from '@/constants/colors';

export default function PDFViewerScreen() {
  const params = useLocalSearchParams<{
    id: string;
    pdfBase64?: string; // Legacy support
    pdfFileUri?: string; // New approach - file URI
    accountNo?: string;
    startDate?: string;
    endDate?: string;
  }>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [isSaving, setIsSaving] = useState(false);
  const [pdfUri, setPdfUri] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pdfFileUri = params.pdfFileUri || '';
  const pdfBase64 = params.pdfBase64 || ''; // Legacy support
  const accountNo = params.accountNo || '';
  const startDate = params.startDate || '';
  const endDate = params.endDate || '';

  // Load PDF from file or use base64 (legacy)
  useEffect(() => {
    const loadPdf = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        let base64Data = '';
        
        if (pdfFileUri) {
          // Read file and convert to base64 for data URI
          const fileInfo = await FileSystem.getInfoAsync(pdfFileUri);
          if (!fileInfo.exists) {
            throw new Error('PDF file not found');
          }
          
          // Read file as base64
          base64Data = await FileSystem.readAsStringAsync(pdfFileUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
        } else if (pdfBase64) {
          // Use base64 directly
          base64Data = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
        } else {
          throw new Error('No PDF data available');
        }

        // Create data URI for PDF - this works better in WebView
        const dataUri = `data:application/pdf;base64,${base64Data}`;
        console.log('=== PDF Viewer ===');
        console.log('Base64 data length:', base64Data.length);
        console.log('Data URI length:', dataUri.length);
        console.log('Data URI preview (first 100 chars):', dataUri.substring(0, 100));
        setPdfUri(dataUri);
      } catch (error: any) {
        setError(error.message || 'Failed to load PDF. Please try again.');
        Alert.alert('Error', error.message || 'Failed to load PDF. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    loadPdf();
  }, [pdfFileUri, pdfBase64, accountNo]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Account Statement',
      headerRight: () => (
        <Pressable
          onPress={handleShare}
          style={styles.shareButton}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Ionicons name="share-outline" size={24} color={Colors.primary} />
          )}
        </Pressable>
      ),
    });
  }, [navigation, isSaving]);

  const handleShare = async () => {
    try {
      setIsSaving(true);

      let fileUriToShare = pdfFileUri;
      
      // If we have a file URI, use it directly; otherwise create one from base64
      if (!fileUriToShare && pdfBase64) {
        // Generate filename
        const dateStr = new Date().toISOString().split('T')[0];
        const filename = `Statement_${accountNo}_${dateStr}.pdf`;
        fileUriToShare = `${FileSystem.documentDirectory}${filename}`;

        // Write PDF file
        await FileSystem.writeAsStringAsync(fileUriToShare, pdfBase64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      if (!fileUriToShare) {
        Alert.alert('Error', 'PDF data is not available.');
        return;
      }

      // Check if sharing is available
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(fileUriToShare, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Account Statement',
        });
      } else {
        const filename = fileUriToShare.split('/').pop() || 'Statement.pdf';
        Alert.alert(
          'Download Complete',
          `Statement saved to: ${filename}`,
          [{ text: 'OK' }]
        );
      }
    } catch (err: any) {
      Alert.alert('Error', 'Failed to share PDF. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading PDF...</Text>
      </View>
    );
  }

  if (error || !pdfUri) {
    return (
      <View style={[styles.container, styles.errorContainer]}>
        <Ionicons name="document-outline" size={64} color={Colors.error} />
        <Text style={styles.errorText}>{error || 'PDF data is not available'}</Text>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {startDate && endDate && (
        <View style={[styles.infoBar, { paddingTop: Math.max(insets.top, 20) }]}>
          <View style={styles.infoItem}>
            <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoText}>
              {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}
            </Text>
          </View>
          {accountNo && (
            <View style={styles.infoItem}>
              <Ionicons name="card-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.infoText}>{accountNo}</Text>
            </View>
          )}
        </View>
      )}
      <WebView
        source={{
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
                <style>
                  * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                  }
                  html, body {
                    width: 100%;
                    height: 100%;
                    overflow: hidden;
                    background-color: #f5f5f5;
                  }
                  iframe {
                    width: 100%;
                    height: 100vh;
                    border: none;
                  }
                </style>
              </head>
              <body>
                <iframe src="${pdfUri}" type="application/pdf" style="width: 100%; height: 100vh;"></iframe>
              </body>
            </html>
          `,
        }}
        style={styles.webview}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading PDF...</Text>
          </View>
        )}
        onError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          setError('Failed to load PDF. The file may be corrupted or inaccessible.');
        }}
        onHttpError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          setError('Failed to load PDF. HTTP error occurred.');
        }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        originWhitelist={['*']}
        mixedContentMode="always"
        scalesPageToFit={true}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  errorContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    padding: 24,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.error,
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
  infoBar: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    flexDirection: 'row',
    gap: 16,
    flexWrap: 'wrap',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  shareButton: {
    padding: 8,
    marginRight: 8,
  },
});


