import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { usePasswordLockStore } from '@/store/passwordLockStore';
import { useSessionStore } from '@/store/sessionStore';

const WARNING_DURATION = 60; // 60 seconds countdown before lock

export function InactivityWarningScreen() {
  const [countdown, setCountdown] = useState(WARNING_DURATION);
  const lock = usePasswordLockStore((state) => state.lock);
  const dismissWarning = usePasswordLockStore((state) => state.dismissWarning);
  const status = useSessionStore((state) => state.status);

  useEffect(() => {
    // Start countdown timer
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          // Time's up, lock the app
          clearInterval(interval);
          lock();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [lock]);

  const handleKeepMeIn = () => {
    // Dismiss warning and reset activity time (dismissWarning already updates lastActiveTime)
    // This should NOT affect the session - user stays logged in
    // Just dismiss the warning - the app content will show again without navigation changes
    dismissWarning();
  };

  const handleLock = () => {
    // Lock immediately
    lock();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Modal
      visible={true}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
        {/* Icon Section */}
        <View style={styles.iconContainer}>
          <View style={styles.iconCircle}>
            <Ionicons name="person-outline" size={64} color={Colors.textInverse} />
            <View style={styles.questionMarkContainer}>
              <Ionicons name="help-circle-outline" size={24} color={Colors.textInverse} style={styles.questionMark1} />
              <Ionicons name="help-circle-outline" size={24} color={Colors.textInverse} style={styles.questionMark2} />
              <Ionicons name="help-circle-outline" size={24} color={Colors.textInverse} style={styles.questionMark3} />
            </View>
          </View>
        </View>

        {/* Text Section */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>Are you still there?</Text>
          <Text style={styles.description}>
            You've been quiet. To keep your details safe, you will be automatically locked in{' '}
            <Text style={styles.countdown}>{formatTime(countdown)}</Text> seconds.
          </Text>
        </View>

        {/* Buttons */}
        <View style={styles.buttonContainer}>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.lockButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={handleLock}
          >
            <Text style={styles.lockButtonText}>Lock</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.keepButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={handleKeepMeIn}
          >
            <Text style={styles.keepButtonText}>Keep me in</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 40,
    width: '100%',
  },
  iconContainer: {
    marginBottom: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: Colors.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  questionMarkContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  questionMark1: {
    position: 'absolute',
    top: 20,
    left: 30,
  },
  questionMark2: {
    position: 'absolute',
    top: 20,
    right: 30,
  },
  questionMark3: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
  },
  textContainer: {
    marginBottom: 48,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.textInverse,
    marginBottom: 16,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: Colors.textInverse,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.9,
  },
  countdown: {
    fontWeight: '700',
    fontSize: 18,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 16,
    width: '100%',
    maxWidth: 400,
  },
  button: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockButton: {
    borderColor: Colors.error,
    backgroundColor: 'transparent',
  },
  keepButton: {
    borderColor: Colors.secondary,
    backgroundColor: Colors.secondary,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  lockButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.error,
  },
  keepButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textInverse,
  },
});

