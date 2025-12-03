import axios from 'axios';

// Cấu hình Base URL (Chạy Docker thì là localhost:8000, hoặc IP máy chủ)
const axiosClient = axios.create({
  baseURL: 'https://api.nguyennhatkhanh.me/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // Timeout sau 10s
});

// Interceptor: Xử lý trước khi gửi request (Ví dụ thêm Token)
axiosClient.interceptors.request.use(async (config) => {
  // Handle token here if needed
  return config;
});

// Interceptor: Xử lý sau khi nhận response (Ví dụ format data, handle lỗi chung)
axiosClient.interceptors.response.use(
  (response) => {
    if (response && response.data) {
      return response.data; // Trả về data luôn cho gọn
    }
    return response;
  },
  (error) => {
    // Handle errors globally
    console.error("API Error:", error);
    throw error;
  }
);

export default axiosClient;