import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  IGGY_MATRIX_USER_ID,
  hermesEnvPath,
  loadMatrixConfig,
  sendIggyMatrixMessage,
} from './iggy-matrix-notify.mjs';

const ENV_KEYS = [
  'HERMES_HOME',
  'MATRIX_HOMESERVER',
  'MATRIX_USER_ID',
  'MATRIX_ACCESS_TOKEN',
  'MATRIX_HOME_ROOM',
  'IGGY_MATRIX_HOMESERVER',
  'IGGY_MATRIX_ROOM_ID',
  'IGGY_MATRIX_ACCESS_TOKEN',
  'IGGY_MATRIX_CREDENTIALS_FILE',
];

describe('iggy matrix notify', () => {
  const saved = {};

  before(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value == null) delete process.env[key];
      else process.env[key] = value;
    }
  });

  function isolateHermesHome() {
    const dir = mkdtempSync(join(tmpdir(), 'hermes-home-'));
    process.env.HERMES_HOME = dir;
    delete process.env.IGGY_MATRIX_CREDENTIALS_FILE;
    delete process.env.IGGY_MATRIX_HOMESERVER;
    delete process.env.IGGY_MATRIX_ROOM_ID;
    delete process.env.IGGY_MATRIX_ACCESS_TOKEN;
    delete process.env.MATRIX_HOMESERVER;
    delete process.env.MATRIX_USER_ID;
    delete process.env.MATRIX_ACCESS_TOKEN;
    delete process.env.MATRIX_HOME_ROOM;
    return dir;
  }

  it('lee MATRIX_* de HERMES_HOME/.env y no exige IGGY_MATRIX_*', () => {
    const dir = isolateHermesHome();
    writeFileSync(
      join(dir, '.env'),
      [
        'MATRIX_HOMESERVER=https://bo5bvc.duckdns.org',
        'MATRIX_USER_ID=@hermesclaw:bo5bvc.duckdns.org',
        'MATRIX_HOME_ROOM=!iggyroom:example.test',
        'MATRIX_ACCESS_TOKEN=matrix-test-token-not-real',
        '',
      ].join('\n'),
      { mode: 0o600 },
    );

    const config = loadMatrixConfig();
    assert.equal(hermesEnvPath(), join(dir, '.env'));
    assert.equal(config.credentialsPath, join(dir, '.env'));
    assert.equal(config.homeserver, 'https://bo5bvc.duckdns.org');
    assert.equal(config.userId, IGGY_MATRIX_USER_ID);
    assert.equal(config.roomId, '!iggyroom:example.test');
    assert.equal(config.accessToken, 'matrix-test-token-not-real');
    assert.deepEqual(config.missing, []);
  });

  it('si falta el .env de Hermes, pide MATRIX_HOME_ROOM y MATRIX_ACCESS_TOKEN', () => {
    isolateHermesHome();
    const config = loadMatrixConfig();
    assert.equal(config.homeserver, 'https://bo5bvc.duckdns.org');
    assert.deepEqual(config.missing, [
      'MATRIX_HOME_ROOM',
      'MATRIX_ACCESS_TOKEN',
    ]);
  });

  it('no usa la copia antigua de .secrets/matrix-hermes.env', () => {
    const dir = isolateHermesHome();
    mkdirSync(join(dir, '.secrets'), { recursive: true });
    writeFileSync(
      join(dir, '.secrets', 'matrix-hermes.env'),
      [
        'MATRIX_HOME_ROOM=!oldroom:example.test',
        'MATRIX_ACCESS_TOKEN=old-matrix-token-not-real',
        '',
      ].join('\n'),
      { mode: 0o600 },
    );

    const config = loadMatrixConfig();
    assert.equal(config.roomId, '');
    assert.equal(config.accessToken, '');
    assert.deepEqual(config.missing, [
      'MATRIX_HOME_ROOM',
      'MATRIX_ACCESS_TOKEN',
    ]);
  });

  it('IGGY_MATRIX_* anula el .env de Hermes', () => {
    const dir = isolateHermesHome();
    writeFileSync(
      join(dir, '.env'),
      [
        'MATRIX_HOME_ROOM=!hermesroom:example.test',
        'MATRIX_ACCESS_TOKEN=hermes-token-not-real',
        '',
      ].join('\n'),
      { mode: 0o600 },
    );
    process.env.IGGY_MATRIX_ROOM_ID = '!override:example.test';
    process.env.IGGY_MATRIX_ACCESS_TOKEN = 'override-token-not-real';

    const config = loadMatrixConfig();
    assert.equal(config.roomId, '!override:example.test');
    assert.equal(config.accessToken, 'override-token-not-real');
    assert.deepEqual(config.missing, []);
  });

  it('envía m.room.message sin filtrar el token en el error HTTP', async () => {
    const received = [];
    const server = createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        received.push({
          url: req.url,
          auth: req.headers.authorization,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ event_id: '$test' }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    const dir = isolateHermesHome();
    writeFileSync(
      join(dir, '.env'),
      [
        `MATRIX_HOMESERVER=http://127.0.0.1:${port}`,
        'MATRIX_HOME_ROOM=!iggyroom:example.test',
        'MATRIX_ACCESS_TOKEN=matrix-test-token-not-real',
        '',
      ].join('\n'),
      { mode: 0o600 },
    );

    try {
      await sendIggyMatrixMessage('hola Iggy');
      assert.equal(received.length, 1);
      assert.match(
        received[0].url,
        /\/_matrix\/client\/v3\/rooms\/(!|%21)iggyroom%3Aexample\.test\/send\/m\.room\.message\//,
      );
      assert.equal(received[0].auth, 'Bearer matrix-test-token-not-real');
      assert.equal(JSON.parse(received[0].body).body, 'hola Iggy');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
