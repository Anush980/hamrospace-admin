import { api } from '@/lib/api';

export interface Health {
  ok: boolean;
  latencyMs: number;
  message: string;
}

/** GET /v1/health with the round-trip time. */
export async function checkHealth(): Promise<Health> {
  const start = performance.now();
  try {
    const message = await api.get<string>('/v1/health', undefined, { auth: false });
    return { ok: true, latencyMs: Math.round(performance.now() - start), message: typeof message === 'string' ? message : 'OK' };
  } catch (e) {
    return { ok: false, latencyMs: Math.round(performance.now() - start), message: e instanceof Error ? e.message : 'Unreachable' };
  }
}
