# Aviso de crédito OpenRouter al chat Matrix de Iggy

Sondeo de `GET https://openrouter.ai/api/v1/credits`. Consultar créditos no llama a un modelo y no gasta saldo.

El usuario habla con Iggy por **Matrix**. El aviso va a ese chat.

## Cambio de nombre: Hermesclaw → Iggy

El 26/12/2026 el usuario (qtp prt) dijo que Hermesclaw es el mismo Iggy al que le cambió el nombre. Después confirmó que en el VPS la cuenta es `openclaw` y es la misma Iggy.

Evidencia:

| Fuente | Qué muestra |
| --- | --- |
| Perfil público, sin token | `GET https://bo5bvc.duckdns.org/_matrix/client/v3/profile/@hermesclaw:bo5bvc.duckdns.org` → `{"displayname":"Iggy"}` (26/12/2026, 11:29 UTC) |
| Cuenta `@iggy:bo5bvc.duckdns.org` | 404, no existe |
| Otras cuentas del mismo homeserver | `@uruiru:…` displayname `URUIRU`; `@krallo:…` displayname `krallo` |
| Repo, ramas y PRs | Siguen llamando Hermesclaw al asistente Matrix del VPS. No documentan el cambio de nombre ni una fecha |
| MXID | Sigue siendo `@hermesclaw:bo5bvc.duckdns.org`. En Matrix el localpart no se renombra |
| VPS, usuario `openclaw` | Gateway vivo: `/home/openclaw/.hermes/.env`. MXID `@hermesclaw:bo5bvc.duckdns.org` |

Conclusión: la cuenta Matrix es la misma. Antes el repo y el MXID la llamaban Hermesclaw. Ahora el nombre visible es Iggy.

## Credenciales Matrix ya existentes

No hace falta crear `~/.credentials/iggy-matrix.env`. En el VPS ese archivo no existe.

El aviso lee por defecto:

- `$HERMES_HOME/.env` si `HERMES_HOME` está definido
- si no, `~/.hermes/.env`
- en el VPS, usuario `openclaw`: `/home/openclaw/.hermes/.env` (modo 600)

Variables que usa:

| Variable | Uso |
| --- | --- |
| `MATRIX_ACCESS_TOKEN` | Token de la cuenta |
| `MATRIX_HOME_ROOM` | Room del chat |
| `MATRIX_HOMESERVER` | Si existe. Si falta, `https://bo5bvc.duckdns.org` |
| `MATRIX_USER_ID` | Identidad; el envío usa room y token |

`IGGY_MATRIX_HOMESERVER`, `IGGY_MATRIX_ROOM_ID` e `IGGY_MATRIX_ACCESS_TOKEN` solo anulan esos valores. No son un requisito.

No se lee `/home/openclaw/.hermes/.secrets/matrix-hermes.env`: es una copia antigua y su token no coincide con el vivo.

El script no escribe ni modifica `.hermes/.env`. No imprime tokens ni room ids.

## Clave OpenRouter

`~/.credentials/openrouter-management.env`

El script lee `OPENROUTER_MANAGEMENT_KEY` (o `OPENROUTER_MANAGEMENT_API_KEY`, o la única variable del archivo). No imprime el valor. Permisos `600`.

## Estado

`runtime/data/openrouter-credits/state.json` guarda el último `total_usage`, los umbrales ya avisados y los mensajes pendientes.

## Instalar en el VPS (usuario `openclaw`)

Este cambio tiene que estar fusionado en `main` antes de instalar. No pegues tokens ni la clave de OpenRouter en el chat.

```bash
test -f /home/openclaw/.credentials/openrouter-management.env && stat -c '%a %U %n' /home/openclaw/.credentials/openrouter-management.env
chmod 600 /home/openclaw/.credentials/openrouter-management.env

# Comprobar el .env vivo de Hermes sin mostrar valores
test -f /home/openclaw/.hermes/.env && stat -c '%a %U %n' /home/openclaw/.hermes/.env
python3 - << 'PY'
from pathlib import Path
needed = ("MATRIX_HOMESERVER", "MATRIX_USER_ID", "MATRIX_ACCESS_TOKEN", "MATRIX_HOME_ROOM")
found = {name: False for name in needed}
for line in Path("/home/openclaw/.hermes/.env").read_text().splitlines():
    raw = line.strip()
    if not raw or raw.startswith("#") or "=" not in raw:
        continue
    key, value = raw.split("=", 1)
    key = key.strip()
    if key.startswith("export "):
        key = key[7:].strip()
    if key in found and value.strip().strip('"').strip("'"):
        found[key] = True
for name in needed:
    print(f"{name}: {'presente' if found[name] else 'ausente'}")
PY

cd /home/openclaw/projects/ageNFT
git fetch origin
git checkout main
git pull origin main

cd runtime
npm run credits:watch:test
```

Si faltan `MATRIX_HOME_ROOM` o `MATRIX_ACCESS_TOKEN` en el `.env` vivo, un sondeo con avisos pendientes termina con código 3 e indica esas dos variables.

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
