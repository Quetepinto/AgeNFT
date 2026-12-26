/**
 * Envío de un aviso al chat Matrix de Iggy.
 * No imprime tokens. No inventa room id. No escribe archivos de credenciales.
 *
 * Homeserver documentado del VPS: https://bo5bvc.duckdns.org
 * Cuenta Matrix: @hermesclaw:bo5bvc.duckdns.org
 * El 26/12/2026 el perfil público de esa cuenta muestra displayname "Iggy".
 *
 * Credenciales por defecto: $HERMES_HOME/.env o ~/.hermes/.env
 * Variables: MATRIX_ACCESS_TOKEN, MATRIX_HOME_ROOM, MATRIX_HOMESERVER.
 * IGGY_MATRIX_* solo anula; no es un requisito.
 * No se lee ~/.hermes/.secrets/matrix-hermes.env (copia antigua).
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const DEFAULT_HOMESERVER = 'https://bo5bvc.duckdns.org';
export const IGGY_MATRIX_USER_ID = '@hermesclaw:bo5bvc.duckdns.org';

export function parseEnvFile(path) {
  const parsed = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const raw = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = raw.indexOf('=');
    if (eq < 0) continue;
    const key = raw.slice(0, eq).trim();
    let value = raw.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

export function hermesHomeDir() {
  return process.env.HERMES_HOME || join(homedir(), '.hermes');
}

export function hermesEnvPath() {
  return join(hermesHomeDir(), '.env');
}

function readEnvFile(path) {
  if (!path || !existsSync(path)) return {};
  const mode = statSync(path).mode & 0o777;
  if (mode !== 0o600) {
    console.error(
      `Aviso: ${path} tiene permisos ${mode.toString(8)}; se esperaba 600.`,
    );
  }
  return parseEnvFile(path);
}

function firstValue(...candidates) {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function loadMatrixConfig() {
  const hermesPath = hermesEnvPath();
  const fromHermes = readEnvFile(hermesPath);

  const overridePath = process.env.IGGY_MATRIX_CREDENTIALS_FILE || '';
  const fromOverrideFile = overridePath ? readEnvFile(overridePath) : {};

  const homeserver = firstValue(
    process.env.IGGY_MATRIX_HOMESERVER,
    fromOverrideFile.IGGY_MATRIX_HOMESERVER,
    process.env.MATRIX_HOMESERVER,
    fromHermes.MATRIX_HOMESERVER,
    DEFAULT_HOMESERVER,
  ).replace(/\/$/, '');

  const roomId = firstValue(
    process.env.IGGY_MATRIX_ROOM_ID,
    fromOverrideFile.IGGY_MATRIX_ROOM_ID,
    process.env.MATRIX_HOME_ROOM,
    fromHermes.MATRIX_HOME_ROOM,
  );

  const accessToken = firstValue(
    process.env.IGGY_MATRIX_ACCESS_TOKEN,
    fromOverrideFile.IGGY_MATRIX_ACCESS_TOKEN,
    process.env.MATRIX_ACCESS_TOKEN,
    fromHermes.MATRIX_ACCESS_TOKEN,
  );

  const userId = firstValue(
    process.env.MATRIX_USER_ID,
    fromHermes.MATRIX_USER_ID,
    IGGY_MATRIX_USER_ID,
  );

  const missing = [];
  if (!roomId) missing.push('MATRIX_HOME_ROOM');
  if (!accessToken) missing.push('MATRIX_ACCESS_TOKEN');

  return {
    homeserver,
    roomId,
    accessToken,
    missing,
    credentialsPath: hermesPath,
    userId,
  };
}

export async function sendIggyMatrixMessage(message, config = loadMatrixConfig()) {
  if (config.missing.length > 0) {
    const err = new Error(
      `Faltan variables Matrix de Iggy: ${config.missing.join(', ')}. El aviso las lee de ${config.credentialsPath} (permisos 600). No pegues el token en el chat.`,
    );
    err.code = 'MISSING_MATRIX_CONFIG';
    err.missing = config.missing;
    throw err;
  }

  const txnId = randomUUID();
  const url =
    `${config.homeserver}/_matrix/client/v3/rooms/` +
    `${encodeURIComponent(config.roomId)}/send/m.room.message/${encodeURIComponent(txnId)}`;

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      msgtype: 'm.text',
      body: message,
    }),
  });

  if (!res.ok) {
    throw new Error(`Matrix send respondió ${res.status}`);
  }
  return { delivered: true };
}
