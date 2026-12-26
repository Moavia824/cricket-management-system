import axios from 'axios';

const isE2E = import.meta.env.MODE === 'e2e';

const axiosClient = axios.create({
  baseURL: isE2E
    ? '/api'
    : import.meta.env.VITE_API_BASE_URL || '/api',

  timeout: 10000,

  headers: {
    Accept: 'application/json',
  },
});

export default axiosClient;