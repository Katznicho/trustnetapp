import { AuthResponse } from '@/types';
import api from './api';

type LoginPayload = {
  username: string;
  password: string;
};

export async function login({ username, password }: LoginPayload): Promise<AuthResponse> {
  const normalizedUsername = username.trim();

  if (!normalizedUsername || !password) {
    throw new Error('Invalid credentials. Please check your username and password.');
  }

  try {
    const requestPayload = {
      username: normalizedUsername,
      password: password,
    };
    
    const response = await api.post('/AuthenticateAgent', requestPayload);

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Authentication failed');
    }

    // Check if authentication was successful (data should be true/1 for success)
    const isAuthenticated = response.data.data === true || response.data.data === 1 || response.data.data === '1';

    if (!isAuthenticated) {
      throw new Error('Invalid credentials. Please check your username and password.');
    }

    // Fetch user profile data to get agent details
    let agentName = normalizedUsername;
    let agentId = normalizedUsername;

    try {
      const profileResponse = await api.post('/GetUserProfileData', {
        userID: normalizedUsername,
      });

      if (profileResponse.data.response === 'success' && profileResponse.data.data) {
        const profileData = typeof profileResponse.data.data === 'string' 
          ? JSON.parse(profileResponse.data.data) 
          : profileResponse.data.data;
        
        agentName = profileData.name || profileData.fullName || normalizedUsername;
        agentId = profileData.id || profileData.userID || normalizedUsername;
      }
    } catch (profileError) {
      // If profile fetch fails, use username as fallback
    }

    // Generate a session token (in a real app, this might come from the backend)
    const token = `trustnet-${normalizedUsername}-${Date.now()}`;

    const authResponse = {
      token,
      agent: {
        id: agentId,
        name: agentName,
        username: normalizedUsername,
      },
    };

    return authResponse;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Authentication failed. Please try again.';
    throw new Error(message);
  }
}

type ForgotPasswordPayload = {
  username: string;
};

export async function forgotPassword({ username }: ForgotPasswordPayload): Promise<{ message: string }> {
  const normalizedUsername = username.trim();

  if (!normalizedUsername) {
    throw new Error('Please enter your username.');
  }

  try {
    const response = await api.post('/ForgotAgentPassword', {
      userName: normalizedUsername,
    });

    console.log('=== Forgot Password API Response ===');
    console.log('Response Type:', typeof response.data);
    console.log('Full Response:', JSON.stringify(response.data, null, 2));
    console.log('Response Keys:', Object.keys(response.data));
    if (response.data.response) {
      console.log('Response.response:', response.data.response);
    }
    if (response.data.message) {
      console.log('Response.message:', response.data.message);
    }
    if (response.data.data !== undefined) {
      console.log('Response.data:', response.data.data);
      console.log('Response.data type:', typeof response.data.data);
    }

    if (response.data.response === 'error') {
      throw new Error(response.data.message || 'Failed to send password reset request');
    }

    // If response is 'success', consider it successful regardless of data value
    // The API may return true, 1, or other values for success
    if (response.data.response === 'success') {
      return {
        message: 'If an account exists with this username, a password reset OTP has been sent to your registered contact.',
      };
    }

    // Fallback: check if data indicates success
    const data = response.data.data;
    const isSuccess = data === true || data === 1 || data === '1' || data === 'true' || String(data).toLowerCase() === 'true';

    if (isSuccess) {
      return {
        message: 'If an account exists with this username, a password reset OTP has been sent to your registered contact.',
      };
    }

    // If we get here and response is not error, still consider it success
    // (some APIs might return success without explicit data)
    return {
      message: 'If an account exists with this username, a password reset OTP has been sent to your registered contact.',
    };
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to send password reset request. Please try again.';
    throw new Error(message);
  }
}

type ResetPasswordPayload = {
  username: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
};

export async function resetPassword({
  username,
  otp,
  newPassword,
  confirmPassword,
}: ResetPasswordPayload): Promise<{ message: string }> {
  const normalizedUsername = username.trim();

  if (!normalizedUsername) {
    throw new Error('Username is required.');
  }

  if (!otp || otp.length < 4) {
    throw new Error('Please enter a valid OTP code.');
  }

  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  if (newPassword !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  try {
    // First verify the OTP
    const verifyResponse = await api.post('/VerifyAgentOTP', {
      userName: normalizedUsername,
      userOTP: otp,
    });

    if (verifyResponse.data.response === 'error') {
      throw new Error(verifyResponse.data.message || 'Invalid OTP code. Please try again.');
    }

    const isOTPValid = verifyResponse.data.data === true || verifyResponse.data.data === 1 || verifyResponse.data.data === '1';

    if (!isOTPValid) {
      throw new Error('Invalid OTP code. Please try again.');
    }

    // If OTP is valid, set the new password
    const setPasswordResponse = await api.post('/SetAgentPassword', {
      userName: normalizedUsername,
      newPassword: newPassword,
    });

    if (setPasswordResponse.data.response === 'error') {
      throw new Error(setPasswordResponse.data.message || 'Failed to reset password. Please try again.');
    }

    const isPasswordSet = setPasswordResponse.data.data === true || setPasswordResponse.data.data === 1 || setPasswordResponse.data.data === '1';

    if (!isPasswordSet) {
      throw new Error('Failed to reset password. Please try again.');
    }

    return {
      message: 'Password has been reset successfully. You can now sign in with your new password.',
    };
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to reset password. Please try again.';
    throw new Error(message);
  }
}


