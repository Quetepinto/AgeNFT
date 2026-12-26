#!/usr/bin/env node
/**
 * Sondeo de saldo OpenRouter para el chat Matrix de Iggy.
 *
 * Lee la clave de gestión desde ~/.credentials/openrouter-management.env
 * (o OPENROUTER_CREDENTIALS_FILE). Nunca imprime la clave.
 *
 * El aviso se envía por Matrix (Client-Server API) al room de Iggy.
 * Homeserver por defecto: https://bo5bvc.duckdns.org
 * Room y token: MATRIX_HOME_ROOM y MATRIX_ACCESS_TOKEN
 * en $HERMES_HOME/.env o ~/.hermes/.env
 * IGGY_MATRIX_* solo anula; no es un requisito.
 *
 * Consultar GET /api/v1/credits no llama a un modelo y no gasta saldo.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAlerts,
  emptyState,
} from './openrouter-credits-logic.mjs';
import {
  loadMatrixConfig,
  sendIggyMatrixMessage,
} from './iggy-matrix-notify.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RUNTIME = join(__dirname, '..');
const DEFAULT_CREDENTIALS = join(homedir(), '.credentials/openrouter-management.env');
const DEFAULT_STATE = join(RUNTIME, 'data/openrouter-credits/state.json');
const CREDITS_URL =
  process.env.OPENROUTER_CREDITS_URL || 'https://openrouter.ai/api/v1/credits';
const KEY_NAMES = [
  'OPENROUTER_MANAGEMENT_KEY',
  'OPENROUTER_MANAGEMENT_API_KEY',
];

function credentialsPath() {
  return process.env.OPENROUTER_CREDENTIALS_FILE || DEFAULT_CREDENTIALS;
}

function statePath() {
  return process.env.OPENROUTER_CREDITS_STATE || DEFAULT_STATE;
}

function parseEnvFile(path) {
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

function loadManagementKey() {
  const path = credentialsPath();
  if (!existsSync(path)) {
    throw new Error(`No encuentro el archivo de credenciales: ${path}`);
  }
  const mode = statSync(path).mode & 0o777;
  if (mode !== 0o600) {
    console.error(
      `Aviso: ${path} tiene permisos ${mode.toString(8)}; se esperaba 600.`,
    );
  }
  const parsed = parseEnvFile(path);
  for (const name of KEY_NAMES) {
    if (parsed[name]) return parsed[name];
  }
  const names = Object.keys(parsed);
  if (names.length === 1 && parsed[names[0]]) return parsed[names[0]];
  throw new Error(
    `El archivo ${path} no tiene OPENROUTER_MANAGEMENT_KEY (ni una sola variable).`,
  );
}

function loadState() {
  const path = statePath();
  if (!existsSync(path)) return emptyState();
  try {
    return { ...emptyState(), ...JSON.parse(readFileSync(path, 'utf8')) };
  } catch {
    throw new Error(`Estado ilegible: ${path}`);
  }
}

function saveState(state) {
  const path = statePath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
}

async function fetchCredits(managementKey) {
  const res = await fetch(CREDITS_URL, {
    headers: { Authorization: `Bearer ${managementKey}` },
  });
  if (!res.ok) {
    throw new Error(`GET /api/v1/credits respondió ${res.status}`);
  }
  const json = await res.json();
  const totalCredits = json?.data?.total_credits;
  const totalUsage = json?.data?.total_usage;
  if (typeof totalCredits !== 'number' || typeof totalUsage !== 'number') {
    throw new Error('GET /api/v1/credits no devolvió total_credits/total_usage');
  }
  return { totalCredits, totalUsage };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const key = loadManagementKey();
  const credits = await fetchCredits(key);
  const previous = loadState();
  const { remaining, messages, state, firstRun } = buildAlerts({
    state: previous,
    totalCredits: credits.totalCredits,
    totalUsage: credits.totalUsage,
  });

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          firstRun,
          total_credits: credits.totalCredits,
          total_usage: credits.totalUsage,
          remaining,
          pending: state.pending_messages,
        },
        null,
        2,
      ),
    );
    return;
  }

  const matrix = loadMatrixConfig();
  const undelivered = [];
  let missingMatrix = matrix.missing;

  for (const message of state.pending_messages) {
    if (missingMatrix.length > 0) {
      console.log(message);
      undelivered.push(message);
      continue;
    }
    try {
      await sendIggyMatrixMessage(message, matrix);
    } catch (err) {
      undelivered.push(message);
      state.pending_messages = undelivered;
      saveState(state);
      throw err;
    }
  }
  state.pending_messages = undelivered;
  saveState(state);

  if (firstRun && messages.length === 0) {
    console.log(
      `Línea base guardada. Usado $${credits.totalUsage.toFixed(2)}. Restante $${remaining.toFixed(2)}.`,
    );
  }

  if (missingMatrix.length > 0 && undelivered.length > 0) {
    console.error(
      `Faltan variables Matrix de Iggy: ${missingMatrix.join(', ')}. El aviso las lee de ${matrix.credentialsPath} (permisos 600). Homeserver por defecto: ${matrix.homeserver}. No pegues el token en el chat.`,
    );
    process.exit(3);
  }
}

main().catch((err) => {
  console.error(err.message || String(err));
  process.exit(err.code === 'MISSING_MATRIX_CONFIG' ? 3 : 1);
});
