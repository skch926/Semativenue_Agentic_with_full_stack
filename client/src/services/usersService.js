import api from "./apiClient";

export async function getProfile() {
  const { data } = await api.get("/api/users/profile");
  return data.data.user;
}

export async function updateProfile(values) {
  const { data } = await api.put("/api/users/profile", values);
  return data.data.user;
}

export async function changePassword(values) {
  const { data } = await api.put("/api/users/change-password", values);
  return data.data;
}
