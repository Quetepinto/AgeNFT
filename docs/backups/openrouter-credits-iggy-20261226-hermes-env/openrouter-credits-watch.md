# Aviso de crédito OpenRouter al chat Matrix de Iggy

Sondeo de `GET https://openrouter.ai/api/v1/credits`. Consultar créditos no llama a un modelo y no gasta saldo.

El usuario habla con Iggy por **Matrix**. El aviso va a ese chat.

## Cambio de nombre: Hermesclaw → Iggy

El 26/12/2026 el usuario (qtp prt) dijo que Hermesclaw es el mismo Iggy al que le cambió el nombre.

Evidencia:

| Fuente | Qué muestra |
| --- | --- |
| Perfil público, sin token | `GET https://bo5bvc.duckdns.org/_matrix/client/v3/profile/@hermesclaw:bo5bvc.duckdns.org` → `{"displayname":"Iggy"}` (26/12/2026, 11:29 UTC) |
| Cuenta `@iggy:bo5bvc.duckdns.org` | 404, no existe |
| Otras cuentas del mismo homeserver | `@uruiru:…` displayname `URUIRU`; `@krallo:…` displayname `krallo` |
| Repo, ramas y PRs | Siguen llamando Hermesclaw al asistente Matrix del VPS. No documentan el cambio de nombre ni una fecha |
| MXID | Sigue siendo `@hermesclaw:bo5bvc.duckdns.org`. En Matrix el localpart no se renombra |

Conclusión: la cuenta Matrix es la misma. Antes el repo y el MXID la llamaban Hermesclaw. Ahora el nombre visible es Iggy. El repo no guarda la fecha del cambio; la evidencia pública es del 26/12/2026.

## Qué hay documentado

| Dato | Estado |
| --- | --- |
| Canal | Matrix (confirmado por el usuario) |
| Cuenta | `@hermesclaw:bo5bvc.duckdns.org`, displayname **Iggy** |
| Homeserver del VPS | `https://bo5bvc.duckdns.org` (`.well-known/matrix/client`) |
| Room del chat | **No está** en el repo, ramas ni PRs |
| Token Matrix | **No está** en el repo ni en este entorno |
| Envío | Client-Server API. Hace falta el token de esa cuenta (o de quien pueda escribir en el room) |

No se inventa un room id. No se envía un mensaje de prueba mientras falten room y token.

## Variables que faltan

En el VPS, usuario `openclaw`, archivo `~/.credentials/iggy-matrix.env` con permisos `600`:

```bash
IGGY_MATRIX_ROOM_ID=
IGGY_MATRIX_ACCESS_TOKEN=
# Opcional. Si falta, se usa https://bo5bvc.duckdns.org
# IGGY_MATRIX_HOMESERVER=https://bo5bvc.duckdns.org
```

Faltan exactamente:

- `IGGY_MATRIX_ROOM_ID` — room del chat con Iggy (`!…:bo5bvc.duckdns.org`)
- `IGGY_MATRIX_ACCESS_TOKEN` — token de `@hermesclaw:bo5bvc.duckdns.org` (displayname Iggy) o de quien pueda escribir en ese room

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
