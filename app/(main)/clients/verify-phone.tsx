import { useState, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Animated,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Countdown, ONBOARDING_STEPS, StepIndicator } from '@/components/form-kit';
import { KeyboardAwareForm } from '@/components/keyboard-aware-form';
import { Colors } from '@/constants/colors';
import {
  sendCustomerRegistrationEmailOTP,
  sendCustomerRegistrationSMSOTP,
  verifyCustomerRegistrationEmailOTP,
  verifyCustomerRegistrationSMSOTP,
} from '@/services/customers';

export default function VerifyPhoneScreen() {
  const params = useLocalSearchParams<{
    registrationNo: string;
    name: string;
    phoneNumber: string;
    email?: string;
    address?: string;
    nationalId: string;
    idType: string;
    idFrontImage?: string;
    idBackImage?: string;
    agentId: string;
  }>();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [emailOtp, setEmailOtp] = useState(['', '', '', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [needsEmailOtp, setNeedsEmailOtp] = useState(false);
  const [smsVerified, setSmsVerified] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [messageOpacity] = useState(new Animated.Value(0));
  const [hasVerificationError, setHasVerificationError] = useState(false);
  const [hasEmailVerificationError, setHasEmailVerificationError] = useState(false);
  
  // Refs for OTP inputs to enable auto-focus
  const otpRefs = useRef<(TextInput | null)[]>([]);
  const emailOtpRefs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    // Start countdown timer
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  // Show message with animation
  const showMessage = (type: 'success' | 'error' | 'info', text: string) => {
    setMessage({ type, text });
    Animated.sequence([
      Animated.timing(messageOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(type === 'error' ? 5000 : 3000),
      Animated.timing(messageOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setMessage(null);
    });
  };

  // Auto-verify when SMS OTP is complete
  useEffect(() => {
    const otpCode = otp.join('');
    const isComplete = otpCode.length === 6 && otp.every((digit) => digit !== '');
    
    // Only auto-verify if there's no error and OTP is complete
    if (!needsEmailOtp && !isVerifying && !smsVerified && isComplete && !hasVerificationError) {
      // Small delay to ensure state is updated
      const timer = setTimeout(() => {
        handleVerify();
      }, 300);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, needsEmailOtp, isVerifying, smsVerified, hasVerificationError]);

  // Auto-verify when Email OTP is complete
  useEffect(() => {
    const emailOtpCode = emailOtp.join('');
    const isComplete = emailOtpCode.length === 6 && emailOtp.every((digit) => digit !== '');
    
    // Only auto-verify if there's no error and OTP is complete
    if (needsEmailOtp && !isVerifying && isComplete && !hasEmailVerificationError) {
      // Small delay to ensure state is updated
      const timer = setTimeout(() => {
        handleEmailOtpVerify();
      }, 300);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailOtp, needsEmailOtp, isVerifying, hasEmailVerificationError]);

  const handleOtpChange = (value: string, index: number, isEmail = false) => {
    const currentOtp = isEmail ? emailOtp : otp;
    const setOtpFn = isEmail ? setEmailOtp : setOtp;
    const refs = isEmail ? emailOtpRefs : otpRefs;

    // Clear error flags when user starts typing
    if (isEmail) {
      setHasEmailVerificationError(false);
    } else {
      setHasVerificationError(false);
    }

    // Only allow numeric characters
    const numericValue = value.replace(/\D/g, '');

    if (numericValue.length > 1) {
      // Handle paste - fill multiple boxes
      const pastedOtp = numericValue.slice(0, 6).split('');
      const newOtp = [...currentOtp];
      pastedOtp.forEach((digit, i) => {
        if (index + i < 6) {
          newOtp[index + i] = digit;
        }
      });
      setOtpFn(newOtp);
      
      // Focus the next empty box or the last box
      const nextEmptyIndex = newOtp.findIndex((digit, i) => i > index && digit === '');
      const focusIndex = nextEmptyIndex !== -1 ? nextEmptyIndex : Math.min(index + pastedOtp.length, 5);
      if (refs.current[focusIndex]) {
        setTimeout(() => refs.current[focusIndex]?.focus(), 100);
      }
    } else if (numericValue.length === 1) {
      // Handle single digit input
      const newOtp = [...currentOtp];
      newOtp[index] = numericValue;
      setOtpFn(newOtp);
      
      // Auto-focus next input if not the last one
      if (index < 5 && numericValue) {
        setTimeout(() => {
          refs.current[index + 1]?.focus();
        }, 50);
      }
    } else if (numericValue.length === 0) {
      // Handle backspace - clear current and focus previous
      const newOtp = [...currentOtp];
      newOtp[index] = '';
      setOtpFn(newOtp);
      
      // Focus previous input on backspace
      if (index > 0) {
        setTimeout(() => {
          refs.current[index - 1]?.focus();
        }, 50);
      }
    }
  };

  const handleVerify = async () => {
    if (!params.registrationNo) {
      showMessage('error', 'Registration number is missing. Please go back and try again.');
      return;
    }

    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      showMessage('error', 'Please enter the complete 6-digit SMS OTP code.');
      return;
    }

    setIsVerifying(true);
    setHasVerificationError(false);
    try {
      // Step 1: Verify SMS OTP
      await verifyCustomerRegistrationSMSOTP(params.registrationNo, otpCode);
      setSmsVerified(true);
      setHasVerificationError(false);

      // Step 2: Only verify email OTP if a real email exists (not placeholder)
      const email = params.email?.trim() || '';
      
      // Only require email verification if email exists and is not a placeholder
      if (email && !email.includes('@trustnet.local')) {
        setNeedsEmailOtp(true);
        setIsVerifying(false);
        showMessage('success', 'SMS OTP verified! Please check your email and enter the email OTP code.');
        return;
      }

      // No email or placeholder email, proceed to final submission
      await handleFinalSubmission();
    } catch (error: any) {
      showMessage('error', error.message || 'Invalid OTP. Please try again.');
      setIsVerifying(false);
      setHasVerificationError(true);
      // Clear OTP field on error
      setOtp(['', '', '', '', '', '']);
      // Focus first input after clearing
      setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 100);
    }
  };

  const handleEmailOtpVerify = async () => {
    if (!params.registrationNo) {
      showMessage('error', 'Registration number is missing.');
      return;
    }

    const emailOtpCode = emailOtp.join('');
    if (emailOtpCode.length !== 6) {
      showMessage('error', 'Please enter the complete 6-digit email OTP code.');
      return;
    }

    setIsVerifying(true);
    setHasEmailVerificationError(false);
    try {
      // Verify Email OTP
      await verifyCustomerRegistrationEmailOTP(params.registrationNo, emailOtpCode);
      
      // Proceed to final submission
      await handleFinalSubmission();
    } catch (error: any) {
      showMessage('error', error.message || 'Invalid email OTP. Please try again.');
      setIsVerifying(false);
      setHasEmailVerificationError(true);
      // Clear email OTP field on error
      setEmailOtp(['', '', '', '', '', '']);
      // Focus first input after clearing
      setTimeout(() => {
        emailOtpRefs.current[0]?.focus();
      }, 100);
    }
  };

  const handleFinalSubmission = async () => {
    // Collect the registration fee (STK push) before final submission
    router.replace({
      pathname: '/(main)/clients/registration-fee',
      params: {
        registrationNo: params.registrationNo,
        name: params.name,
        phoneNumber: params.phoneNumber,
        email: params.email || '',
        address: params.address || '',
        nationalId: params.nationalId,
        idType: params.idType,
        ...(params.idFrontImage && { idFrontImage: params.idFrontImage }),
        ...(params.idBackImage && { idBackImage: params.idBackImage }),
        agentId: params.agentId,
      },
    });
  };

  const handleResendOtp = async () => {
    if (!params.registrationNo) {
      showMessage('error', 'Registration number is missing. Please start the registration again.');
      return;
    }
    setCanResend(false);
    try {
      if (needsEmailOtp) {
        await sendCustomerRegistrationEmailOTP(params.registrationNo);
        setEmailOtp(['', '', '', '', '', '']);
        showMessage('success', `A new code has been sent to ${params.email}.`);
      } else {
        await sendCustomerRegistrationSMSOTP(params.registrationNo);
        setOtp(['', '', '', '', '', '']);
        showMessage('success', `A new code has been sent to ${params.phoneNumber}.`);
      }
      setTimer(60);
    } catch (error: any) {
      // Let the agent try again straight away
      setCanResend(true);
      showMessage('error', error.message || 'Could not resend the code. Please try again.');
    }
  };

  const isOtpComplete = otp.every((digit) => digit !== '');
  const isEmailOtpComplete = emailOtp.every((digit) => digit !== '');

  return (
    <KeyboardAwareForm style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={Colors.primary} />
          </Pressable>
          <Text style={styles.title}>
            {needsEmailOtp ? 'Verify Email' : 'Verify Phone Number'}
          </Text>
          <Text style={styles.subtitle}>
            {needsEmailOtp ? (
              <>
                We’ve sent a 6-digit verification code to{'\n'}
                <Text style={styles.phoneNumber}>{params.email}</Text>
              </>
            ) : (
              <>
                We’ve sent a 6-digit verification code to{'\n'}
                <Text style={styles.phoneNumber}>{params.phoneNumber}</Text>
              </>
            )}
          </Text>
        </View>

        <View style={{ marginBottom: 20 }}>
          <StepIndicator steps={ONBOARDING_STEPS} current={3} />
        </View>

        {/* Message Banner */}
        {message && (
          <Animated.View
            style={[
              styles.messageContainer,
              message.type === 'success' && styles.messageSuccess,
              message.type === 'error' && styles.messageError,
              message.type === 'info' && styles.messageInfo,
              { opacity: messageOpacity },
            ]}
          >
            <Ionicons
              name={
                message.type === 'success'
                  ? 'checkmark-circle'
                  : message.type === 'error'
                  ? 'close-circle'
                  : 'information-circle'
              }
              size={20}
              color={
                message.type === 'success'
                  ? Colors.success
                  : message.type === 'error'
                  ? Colors.error
                  : Colors.info
              }
            />
            <Text
              style={[
                styles.messageText,
                message.type === 'success' && styles.messageTextSuccess,
                message.type === 'error' && styles.messageTextError,
                message.type === 'info' && styles.messageTextInfo,
              ]}
            >
              {message.text}
            </Text>
          </Animated.View>
        )}

        {!needsEmailOtp ? (
          <>
            <View style={styles.otpContainer}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    otpRefs.current[index] = ref;
                  }}
                  style={[styles.otpInput, digit && styles.otpInputFilled]}
                  value={digit}
                  onChangeText={(value) => handleOtpChange(value, index, false)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                  editable={!isVerifying}
                  autoFocus={index === 0}
                />
              ))}
            </View>

            {isVerifying && (
              <View style={styles.verifyingContainer}>
                <ActivityIndicator color={Colors.primary} size="small" />
                <Text style={styles.verifyingText}>Verifying...</Text>
              </View>
            )}
          </>
        ) : (
          <>
            <View style={styles.otpContainer}>
              {emailOtp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    emailOtpRefs.current[index] = ref;
                  }}
                  style={[styles.otpInput, digit && styles.otpInputFilled]}
                  value={digit}
                  onChangeText={(value) => handleOtpChange(value, index, true)}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                  editable={!isVerifying}
                  autoFocus={index === 0}
                />
              ))}
            </View>

            {isVerifying && (
              <View style={styles.verifyingContainer}>
                <ActivityIndicator color={Colors.primary} size="small" />
                <Text style={styles.verifyingText}>Verifying...</Text>
              </View>
            )}
          </>
        )}

        <View style={styles.resendContainer}>
          <Text style={styles.resendText}>Didn’t receive the code?</Text>
          {canResend ? (
            <Pressable
              onPress={handleResendOtp}
              disabled={isVerifying}
              style={({ pressed }) => [styles.resendButton, pressed && { opacity: 0.7 }]}
              hitSlop={8}
            >
              <Ionicons name="refresh" size={16} color={Colors.secondary} />
              <Text style={styles.resendLink}>Resend code</Text>
            </Pressable>
          ) : (
            <Countdown compact remaining={timer} total={60} label="Resend code in" />
          )}
        </View>
      </KeyboardAwareForm>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  header: {
    marginBottom: 20,
  },
  backButton: {
    marginBottom: 16,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0A2351',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#4A5568',
    lineHeight: 24,
  },
  phoneNumber: {
    fontWeight: '600',
    color: '#0A2351',
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 32,
    gap: 12,
  },
  otpInput: {
    flex: 1,
    height: 60,
    borderWidth: 2,
    borderColor: '#CBD5E0',
    borderRadius: 12,
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: '#FFFFFF',
    color: '#0A2351',
  },
  otpInputFilled: {
    borderColor: '#0A2351',
    backgroundColor: '#F0F4F8',
  },
  verifyButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#0A2351',
    marginBottom: 24,
  },
  verifyButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  verifyButtonPressed: {
    opacity: 0.85,
  },
  verifyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  resendContainer: {
    alignItems: 'center',
    gap: 8,
  },
  resendText: {
    fontSize: 14,
    color: '#4A5568',
  },
  resendLink: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
  },
  resendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerText: {
    fontSize: 14,
    color: '#94A3B8',
  },
  verifyingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 24,
    paddingVertical: 16,
  },
  verifyingText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    gap: 12,
  },
  messageSuccess: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  messageError: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  messageInfo: {
    backgroundColor: Colors.infoLight,
    borderWidth: 1,
    borderColor: Colors.info,
  },
  messageText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  messageTextSuccess: {
    color: '#065F46',
  },
  messageTextError: {
    color: '#991B1B',
  },
  messageTextInfo: {
    color: '#1E40AF',
  },
});


