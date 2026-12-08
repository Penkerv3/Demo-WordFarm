// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 5] Ráp API chuẩn Clean với Axios + Interceptors
// Tự động đính kèm JWT Bearer Token vào Header & xử lý lỗi RFC 9457 thống nhất.
// ============================================================================
import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5055';

// Khởi tạo Axios Instance dùng chung toàn ứng dụng
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 3500, // Timeout gọn để nếu chưa bật BackEnd C# sẽ chuyển mượt sang chế độ Local
  headers: { 'Content-Type': 'application/json' },
});

// Request Interceptor: tự động gắn Authorization: Bearer <JWT> trước khi gửi tới ASP.NET Core
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('wf_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response Interceptor: tự động xoay vòng RefreshToken khi gặp HTTP 401 Unauthorized
apiClient.interceptors.response.use(
  (res) => res,
  async (err) => {
    const orig = err.config;
    if (err.response?.status === 401 && !orig?._retry) {
      const rt = localStorage.getItem('wf_refresh_token');
      if (rt) {
        orig._retry = true;
        try {
          const r = await axios.post(`${API_BASE_URL}/api/auth/refresh`, { refreshToken: rt });
          localStorage.setItem('wf_access_token', r.data.accessToken);
          localStorage.setItem('wf_refresh_token', r.data.refreshToken);
          orig.headers.Authorization = `Bearer ${r.data.accessToken}`;
          return apiClient(orig);
        } catch {
          localStorage.removeItem('wf_access_token');
          localStorage.removeItem('wf_refresh_token');
        }
      }
    }
    return Promise.reject(err);
  }
);
