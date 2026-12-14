import api from "./apiClient";

export async function analyzeArxiv(arxivId) {
  const form = new FormData();
  form.append("arxivId", arxivId);
  const { data } = await api.post("/api/papers/analyze", form);
  return data.data;
}

export async function analyzePdf(file, onUploadProgress) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/api/papers/analyze", form, {
    onUploadProgress: (event) => {
      if (event.total) onUploadProgress?.(Math.round((event.loaded * 100) / event.total));
    },
  });
  return data.data;
}

export async function getHistory({ page = 1, limit = 10, order = "desc", q = "" } = {}) {
  const { data } = await api.get("/api/papers/history", {
    params: { page, limit, order, ...(q ? { q } : {}) },
  });
  return data.data;
}

export async function getPaper(id) {
  const { data } = await api.get(`/api/papers/${id}`);
  return data.data;
}

export async function deletePaper(id) {
  const { data } = await api.delete(`/api/papers/${id}`);
  return data.data;
}
