import axios from "axios";

export const TOKEN_KEY = "semantivenue_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000",
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Only these 401 codes mean the session itself is no longer valid. Other 401s,
// such as "invalid_current_password" on the profile page, are ordinary form
// errors and must not sign the user out.
const SESSION_ERROR_CODES = new Set(["authentication_required", "invalid_token"]);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const code = error.response?.data?.error?.code;
    if (
      error.response?.status === 401 &&
      SESSION_ERROR_CODES.has(code) &&
      window.localStorage.getItem(TOKEN_KEY)
    ) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("semantivenue:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error, fallback = "Something went wrong. Please try again.") {
  const apiError = error.response?.data?.error;
  const validationDetails = apiError?.details?.map((item) => item.message).filter(Boolean).join(" ");
  return validationDetails || apiError?.message || error.message || fallback;
}

export default api;
