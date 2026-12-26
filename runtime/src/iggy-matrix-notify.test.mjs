import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  IGGY_MATRIX_USER_ID,
  loadMatrixConfig,
  sendIggyMatrixMessage,
} from './iggy-matrix-notify.mjs';

describe('iggy matrix notify', () => {
  const saved = {};

  before(() => {
    for (const key of [
      'IGGY_MATRIX_HOMESERVER',
      'IGGY_MATRIX_ROOM_ID',
      'IGGY_MATRIX_ACCESS_TOKEN',
      'IGGY_MATRIX_CREDENTIALS_FILE',
    ]) {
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

  it('usa el homeserver documentado y exige room y token', () => {
    process.env.IGGY_MATRIX_CREDENTIALS_FILE = join(
      tmpdir(),
      'iggy-matrix-missing.env',
    );
    const config = loadMatrixConfig();
    assert.equal(config.homeserver, 'https://bo5bvc.duckdns.org');
    assert.equal(config.userId, IGGY_MATRIX_USER_ID);
    assert.equal(IGGY_MATRIX_USER_ID, '@hermesclaw:bo5bvc.duckdns.org');
    assert.deepEqual(config.missing, [
      'IGGY_MATRIX_ROOM_ID',
      'IGGY_MATRIX_ACCESS_TOKEN',
    ]);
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

    const dir = mkdtempSync(join(tmpdir(), 'iggy-matrix-'));
    const creds = join(dir, 'iggy-matrix.env');
    writeFileSync(
      creds,
      [
        `IGGY_MATRIX_HOMESERVER=http://127.0.0.1:${port}`,
        'IGGY_MATRIX_ROOM_ID=!iggyroom:example.test',
        'IGGY_MATRIX_ACCESS_TOKEN=matrix-test-token-not-real',
        '',
      ].join('\n'),
      { mode: 0o600 },
    );
    process.env.IGGY_MATRIX_CREDENTIALS_FILE = creds;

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
