export class SupabaseBuildStore {
  constructor({ url, serviceRoleKey, fetchImpl = fetch }) {
    this.baseUrl = url.replace(/\/$/, '');
    this.key = serviceRoleKey;
    this.fetch = fetchImpl;
  }

  async call(path, options = {}) {
    const response = await this.fetch(`${this.baseUrl}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: this.key,
        Authorization: `Bearer ${this.key}`,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });
    if (!response.ok) throw new Error(`build_store_failed_${response.status}`);
    if (response.status === 204) return [];
    return response.json();
  }

  async findByIdempotency(ownerSub, idempotencyKey) {
    const rows = await this.call(`build_requests?owner_sub=eq.${encodeURIComponent(ownerSub)}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=*`);
    return rows[0] ?? null;
  }

  async insertOrGet(record) {
    const inserted = await this.call('build_requests?on_conflict=owner_sub,idempotency_key', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(record)
    });
    if (inserted.length) return { record: inserted[0], inserted: true };
    const existing = await this.call(`build_requests?owner_sub=eq.${encodeURIComponent(record.owner_sub)}&idempotency_key=eq.${encodeURIComponent(record.idempotency_key)}&select=*`);
    if (!existing.length) throw new Error('idempotency_record_not_found');
    return { record: existing[0], inserted: false };
  }

  async get(requestId, ownerSub) {
    const rows = await this.call(`build_requests?request_id=eq.${encodeURIComponent(requestId)}&owner_sub=eq.${encodeURIComponent(ownerSub)}&select=*`);
    return rows[0] ?? null;
  }

  async update(requestId, ownerSub, patch) {
    const rows = await this.call(`build_requests?request_id=eq.${encodeURIComponent(requestId)}&owner_sub=eq.${encodeURIComponent(ownerSub)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() })
    });
    return rows[0] ?? null;
  }
}
