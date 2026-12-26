export function requireEnv(name: string): string {
  const value = process.env[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Manjka okoljska spremenljivka ${name}.`);
  }
  return value;
}

export function parseOriginList(raw: string | undefined, fallback: string): string[] {
  const source = typeof raw === 'string' && raw.trim().length > 0 ? raw : fallback;
  return source
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}

export function getFrontendOrigins(): string[] {
  return parseOriginList(process.env.FRONTEND_URL, 'http://localhost:5173');
}

export function getFrontendUrl(): string {
  return getFrontendOrigins()[0] ?? 'http://localhost:5173';
}

/**
 * Hostnames that belong to this deployment (frontend + public API host).
 * Used by R2 to prevent redirect loops back into our own application.
 */
export function getConfiguredOwnHostnames(): string[] {
  const origins = getFrontendOrigins();
  const extra = [process.env.API_PUBLIC_URL, process.env.RENDER_EXTERNAL_URL, process.env.APP_PUBLIC_URL];
  const hosts = new Set<string>();

  for (const origin of [...origins, ...extra]) {
    if (!origin) {
      continue;
    }
    try {
      const parsed = new URL(origin);
      if (parsed.hostname) {
        hosts.add(parsed.hostname.toLowerCase());
      }
    } catch {
      // Ignore malformed optional configuration values.
    }
  }

  return [...hosts];
}
