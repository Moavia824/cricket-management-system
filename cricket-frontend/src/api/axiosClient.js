import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,

  headers: {
    Accept: 'application/json',
  },
});

export default axiosClient;