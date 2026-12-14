import api from "./apiClient";

export async function getDashboardStats() {
  const { data } = await api.get("/api/dashboard/stats");
  return data.data;
}
