export const API_ROOT_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

export async function requestJson(path, options = {}) {
  const response = await fetch(`${API_ROOT_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.message || `Yêu cầu thất bại (${response.status}).`,
    );
  }
  return payload;
}
