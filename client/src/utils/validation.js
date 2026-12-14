export function validatePassword(password) {
  const bytes = new TextEncoder().encode(password).length;
  return password.length >= 8 && bytes <= 72 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export function validatePdf(file, maxBytes) {
  if (!file) return "Choose a PDF file to continue.";
  if (!file.name.toLowerCase().endsWith(".pdf")) return "The file name must end in .pdf.";
  if (!["application/pdf", "application/octet-stream"].includes(file.type)) {
    return "Choose a PDF file. This file type is not accepted.";
  }
  if (file.size > maxBytes) return `The file must be smaller than ${formatBytes(maxBytes)}.`;
  return "";
}

export function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)} MiB`;
  return `${Math.ceil(bytes / 1024)} KiB`;
}

export function formatDate(value, options = { dateStyle: "medium" }) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(undefined, options).format(date);
}

export function getInitials(name = "Researcher") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "R";
}
