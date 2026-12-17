import axios, { type AxiosResponse } from 'axios';

const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

const getCache = new Map<string, { exp: number; req: Promise<AxiosResponse> }>();
export function cachedGet<T = any>(url: string, ttlMs = 30000): Promise<AxiosResponse<T>> {
  const hit = getCache.get(url);
  if (hit && hit.exp > Date.now()) return hit.req as Promise<AxiosResponse<T>>;
  const req = axiosInstance.get<T>(url).catch((e) => { getCache.delete(url); throw e; });
  getCache.set(url, { exp: Date.now() + ttlMs, req });
  return req;
}

export default axiosInstance;
