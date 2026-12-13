// Read a template with a literal <db_password> marker. No secret in the URL we log.
export function readConfig(env) {
  const port = Number(env.PORT ?? 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const clientOrigin = env.CLIENT_ORIGIN;
  let parsed;
  try {
    parsed = new URL(clientOrigin);
  } catch {
    throw new Error('Set CLIENT_ORIGIN to the exact frontend origin.');
  }
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.origin !== clientOrigin) {
    throw new Error('CLIENT_ORIGIN must contain only scheme, host and optional port.');
  }

  const template = env.MONGODB_URI ?? '';
  const password = env.MONGODB_PASSWORD;
  const dbName = env.MONGODB_DB;
  if (!/^[a-zA-Z0-9_-]{1,63}$/.test(dbName ?? '')) {
    throw new Error('Set a valid MONGODB_DB.');
  }
  if (!/^mongodb\+srv:\/\/[^:@/\s<>]+:<db_password>@[a-zA-Z0-9.-]+\.mongodb\.net\/(?:\?[^\s<>]*)?$/.test(template)) {
    throw new Error('Use the Atlas SRV template with username, <db_password>, host and / before any query.');
  }
  if (!password || password === 'replace-locally') {
    throw new Error('Set MONGODB_PASSWORD privately in server/.env.');
  }
  return {
    port, clientOrigin, dbName,
    uri: template.replace('<db_password>', encodeURIComponent(password)),
  };
}
