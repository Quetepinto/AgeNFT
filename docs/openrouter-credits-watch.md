# Aviso de crédito OpenRouter al chat Matrix de Iggy

Sondeo de `GET https://openrouter.ai/api/v1/credits`. Consultar créditos no llama a un modelo y no gasta saldo.

El usuario habla con Iggy por **Matrix**. El aviso va a ese chat.

## Qué hay documentado

| Dato | Estado |
| --- | --- |
| Canal | Matrix (confirmado por el usuario) |
| Perfil | Iggy = perfil Hermes de modo pro (TRNXP/Camino) |
| Homeserver del VPS | `https://bo5bvc.duckdns.org` (`.well-known/matrix/client`) |
| MXID documentado en Matrix | `@hermesclaw:bo5bvc.duckdns.org` es **Hermesclaw**, no Iggy |
| Room de Iggy | **No está** en el repo, ramas ni PRs |
| Token Matrix de Iggy | **No está** en el repo |
| Envío Matrix en el repo | No había `matrix-bot.mjs` ni otro cliente. Este script usa la Client-Server API |

No se usa Hermesclaw, URUIRU ni TranXp. No se inventa un room id.

## Variables que faltan

En el VPS, usuario `openclaw`, archivo `~/.credentials/iggy-matrix.env` con permisos `600`:

```bash
IGGY_MATRIX_ROOM_ID=
IGGY_MATRIX_ACCESS_TOKEN=
# Opcional. Si falta, se usa https://bo5bvc.duckdns.org
# IGGY_MATRIX_HOMESERVER=https://bo5bvc.duckdns.org
```

Faltan exactamente:

- `IGGY_MATRIX_ROOM_ID` — room del chat de Iggy (`!…:bo5bvc.duckdns.org`)
- `IGGY_MATRIX_ACCESS_TOKEN` — token del bot o usuario Matrix que puede escribir en ese room

No pegues el token ni la clave de OpenRouter en el chat.

## Clave OpenRouter

`~/.credentials/openrouter-management.env`

El script lee `OPENROUTER_MANAGEMENT_KEY` (o `OPENROUTER_MANAGEMENT_API_KEY`, o la única variable del archivo). No imprime el valor. Permisos `600`.

## Estado

`runtime/data/openrouter-credits/state.json` guarda el último `total_usage`, los umbrales ya avisados y los mensajes pendientes.

## Instalar en el VPS (usuario `openclaw`)

```bash
test -f /home/openclaw/.credentials/openrouter-management.env && stat -c '%a %U %n' /home/openclaw/.credentials/openrouter-management.env
chmod 600 /home/openclaw/.credentials/openrouter-management.env

# Crear el archivo Matrix sin mostrar secretos en el chat
install -m 600 /dev/null /home/openclaw/.credentials/iggy-matrix.env
# Edítalo en el VPS y rellena IGGY_MATRIX_ROOM_ID e IGGY_MATRIX_ACCESS_TOKEN
chmod 600 /home/openclaw/.credentials/iggy-matrix.env
stat -c '%a %U %n' /home/openclaw/.credentials/iggy-matrix.env

cd /home/openclaw/projects/ageNFT
git fetch origin
git checkout main
git pull origin main

cd runtime
npm run credits:watch:test
```

Si faltan room o token, un sondeo con avisos pendientes termina con código 3 e indica esas dos variables.

### systemd de usuario (recomendado)

```bash
mkdir -p /home/openclaw/.config/systemd/user
cp /home/openclaw/projects/ageNFT/runtime/systemd/openrouter-credits-watch.service /home/openclaw/.config/systemd/user/
cp /home/openclaw/projects/ageNFT/runtime/systemd/openrouter-credits-watch.timer /home/openclaw/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now openrouter-credits-watch.timer
systemctl --user list-timers openrouter-credits-watch.timer
```

### cron (alternativa)

```cron
*/5 * * * * cd /home/openclaw/projects/ageNFT/runtime && /usr/bin/node src/openrouter-credits-watch.mjs >> /home/openclaw/.local/state/openrouter-credits-watch.log 2>&1
```

## Qué avisa

- Cada vez que `total_usage` cruza un dólar entero (`$1`, `$2`, …).
- Cuando `total_credits - total_usage` baja de 10 y de 5.
- Si recargan y el restante vuelve a 10 o más / 5 o más, esos umbrales se rearman.
- El primer sondeo guarda la línea base y no reproduce dólares ya gastados. Si el restante ya está bajo 10 o 5, sí avisa.
