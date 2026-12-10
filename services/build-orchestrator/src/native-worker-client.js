export function createNativeWorkerSchedulerClient({ baseUrl, tokenProvider, fetchImpl = fetch, timeoutMs = 30000 }) {
  const endpoint = new URL(baseUrl);
  if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost" && endpoint.hostname !== "127.0.0.1") {
    throw new Error("Native worker API must use HTTPS outside localhost.");
  }
  if (typeof tokenProvider !== "function") throw new Error("A rotating workload token provider is required.");
  async function request(path, body = {}) {
    const token = await tokenProvider();
    if (typeof token !== "string" || !token) throw new Error("Workload identity token is unavailable.");
    const response = await fetchImpl(new URL(path, endpoint), {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message ?? `Native worker API failed (HTTP ${response.status}).`);
      error.code = data.error ?? "NATIVE_WORKER_API_FAILED";
      error.status = response.status;
      throw error;
    }
    return data;
  }
  return Object.freeze({
    async registerWorker() { return request("/v1/native/worker/register"); },
    async heartbeatWorker() { return request("/v1/native/worker/heartbeat"); },
    async leaseNext() { const result = await request("/v1/native/worker/lease"); return result.job; },
    async heartbeat({ jobId, leaseToken }) { return request(`/v1/native/worker/jobs/${jobId}/heartbeat`, { leaseToken }); },
    async finish({ jobId, leaseToken, outcome }) { return request(`/v1/native/worker/jobs/${jobId}/finish`, { leaseToken, outcome }); }
  });
}
