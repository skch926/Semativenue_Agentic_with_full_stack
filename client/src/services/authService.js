import api from "./apiClient";

export async function login(credentials) {
  const { data } = await api.post("/api/auth/login", credentials);
  return data.data;
}

export async function register(details) {
  const { data } = await api.post("/api/auth/register", details);
  return data.data;
}

export async function getCurrentUser() {
  const { data } = await api.get("/api/auth/me");
  return data.data.user;
}
