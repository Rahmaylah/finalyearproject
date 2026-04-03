import axios from 'axios';

// Create axios instance with default config
const axiosInstance = axios.create({
  baseURL: 'http://localhost:8000',
  withCredentials: true, // CRITICAL: Sends cookies for authentication
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for debugging
axiosInstance.interceptors.request.use(
  (config) => {
    console.log(`[REQUEST] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for debugging and error handling
axiosInstance.interceptors.response.use(
  (response) => {
    console.log(`[RESPONSE] ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    if (error.response) {
      console.error(`[ERROR] ${error.response.status} ${error.config?.url}`);
      console.error('Error details:', error.response.data);
    } else if (error.request) {
      console.error('[ERROR] No response received from server');
    } else {
      console.error('[ERROR]', error.message);
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;