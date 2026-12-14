import api from "./apiClient";

export async function getRecommendations() {
  const { data } = await api.get("/api/recommendations");
  return data.data.items;
}

export async function saveRecommendation(recommendationId) {
  const { data } = await api.post(`/api/recommendations/${recommendationId}/save`);
  return data.data.savedRecommendation;
}

export async function deleteRecommendation(id) {
  const { data } = await api.delete(`/api/recommendations/${id}/save`);
  return data.data;
}
