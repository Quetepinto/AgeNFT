/**
 * Envío de un aviso al chat Matrix de Iggy.
 * No imprime tokens. No inventa room id.
 *
 * Homeserver documentado del VPS: https://bo5bvc.duckdns.org
 * Cuenta Matrix: @hermesclaw:bo5bvc.duckdns.org
 * El 26/12/2026 el perfil público de esa cuenta muestra displayname "Iggy".
 * El MXID no cambió. El repo no publica el room ni el token.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const DEFAULT_HOMESERVER = 'https://bo5bvc.duckdns.org';
export const IGGY_MATRIX_USER_ID = '@hermesclaw:bo5bvc.duckdns.org';
export const DEFAULT_MATRIX_CREDENTIALS = join(
  homedir(),
  '.credentials/iggy-matrix.env',
);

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

function matrixCredentialsPath() {
  return process.env.IGGY_MATRIX_CREDENTIALS_FILE || DEFAULT_MATRIX_CREDENTIALS;
}

export function loadMatrixConfig() {
  const fromFile = {};
  const path = matrixCredentialsPath();
  if (existsSync(path)) {
    const mode = statSync(path).mode & 0o777;
    if (mode !== 0o600) {
      console.error(
        `Aviso: ${path} tiene permisos ${mode.toString(8)}; se esperaba 600.`,
      );
    }
    Object.assign(fromFile, parseEnvFile(path));
  }

  const homeserver = (
    process.env.IGGY_MATRIX_HOMESERVER ||
    fromFile.IGGY_MATRIX_HOMESERVER ||
    DEFAULT_HOMESERVER
  ).replace(/\/$/, '');
  const roomId =
    process.env.IGGY_MATRIX_ROOM_ID || fromFile.IGGY_MATRIX_ROOM_ID || '';
  const accessToken =
    process.env.IGGY_MATRIX_ACCESS_TOKEN ||
    fromFile.IGGY_MATRIX_ACCESS_TOKEN ||
    '';

  const missing = [];
  if (!roomId) missing.push('IGGY_MATRIX_ROOM_ID');
  if (!accessToken) missing.push('IGGY_MATRIX_ACCESS_TOKEN');

  return {
    homeserver,
    roomId,
    accessToken,
    missing,
    credentialsPath: path,
    userId: IGGY_MATRIX_USER_ID,
  };
}

export async function sendIggyMatrixMessage(message, config = loadMatrixConfig()) {
  if (config.missing.length > 0) {
    const err = new Error(
      `Faltan variables Matrix de Iggy: ${config.missing.join(', ')}. Ponlas en ${config.credentialsPath} (permisos 600). No pegues el token en el chat.`,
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
