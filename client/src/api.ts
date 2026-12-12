import type { User } from './types'

let accessToken: string | null = null;
let onSessionChange: (user: User | null) => void = () => {};

export const setSessionListener = (fn: ( user: User | null) => void) => (onSessionChange = fn);
export const setAccessToken = (token: string | null) => (accessToken = token);

export class ApiError extends Error {
    constructor( 
        public status: number,
        message: string,
        public errors: { path: string; message: string }[] = []
    ) {
        super(message);
    }
}

type Session = { accessToken: string; user: User };
let refreshing: Promise<Session | null> | null = null;

export function refreshSession(): Promise<Session | null> {
    refreshing ??=fetch('/api/auth/refresh', { method: 'POST', credentials: 'include'})
        .then((res) => (res.ok ? (res.json() as Promise<Session>): null))
        .catch(() => null)
        .then((session) => {
            accessToken = session?.accessToken ?? null;
            onSessionChange(session?.user ?? null);
            return session;
        })
        .finally(() => (refreshing = null));
        return refreshing;
}

type Options = { method?: string; body?: unknown; form?: FormData };

export async function api<T = unknown>
(path: string, 
    { method = 'GET', body , form }: 
        Options = {}): 
            Promise<T> {
                const send = () => 
                    fetch(`/api${path}`, {
                        method,
                        credentials: 'include',
                        headers: {
                            ...(accessToken && { Authorization: `Bearer ${accessToken}`}),
                            ...(body !== undefined && { 'Content-Type': 'application/json' }),
                        },
                        body: form ?? (body!==undefined ? JSON.stringify(body): undefined),
                    });
                
                let res = await send();
                if (res.status === 401 && accessToken && !path.startsWith('/auth/')) {
                    if (await refreshSession()) res = await send();
                }
                const data = res.status === 204 ? null: await res.json().catch(() => null);
                if (!res.ok) { 
                    const msg = data?.errors?.length
                    ? data.errors.map((e: { path: string; message: string}) => `${e.path || 'input'}:
                    ${e.message}`).join('·')
                    : data?.message || `Request failed (${res.status})`;
                    throw new ApiError(res.status, msg, data?.errors);
                }
                return data as T;
}

export const qs = (params: Record<string, string | number | undefined | null>) => {
    const p = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && v!== '' && p.set(k, String(v)));
    const s = p.toString();
    return s ? `?${s}` : '';
}