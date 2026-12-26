import axios from 'axios';

const api = axios.create({
  baseURL: 'https://graph.trustnet.co.ug/api', // production
  // baseURL: 'https://api-test.trustnet.co.ug/api', // test
  // baseURL: 'https://trustnet.emicon-group.com/AgentAPI/api',
  // baseURL: 'https://tfs.emicon-group.com/AgentAPI/api',
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor to add auth token if available
api.interceptors.request.use(
  (config) => {
    // Token will be added by individual service calls if needed
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      // Server responded with error status
      const message = error.response.data?.message || error.message || 'An error occurred';
      return Promise.reject(new Error(message));
    } else if (error.request) {
      // Request made but no response received
      // Check for SSL certificate errors
      const requestResponse = error.request?._response;
      if (requestResponse && typeof requestResponse === 'string') {
        if (requestResponse.includes('CertPathValidatorException') || 
            requestResponse.includes('Trust anchor') ||
            requestResponse.includes('certificate') ||
            requestResponse.includes('SSL')) {
          return Promise.reject(new Error('SSL certificate error. The server certificate could not be verified. Please contact support.'));
        }
      }
      
      // Check if it's a timeout
      if (error.code === 'ETIMEDOUT' || error.message?.includes('timeout')) {
        return Promise.reject(new Error('Request timed out. Please try again.'));
      }
      
      // Generic error message
      const errorMessage = error.message || 'An error occurred. Please try again.';
      return Promise.reject(new Error(errorMessage));
    } else {
      // Error in request setup
      return Promise.reject(error);
    }
  }
);

export default api;


