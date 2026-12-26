# Aviso de crédito OpenRouter al chat de Iggy

Sondeo de `GET https://openrouter.ai/api/v1/credits`. Consultar créditos no llama a un modelo y no gasta saldo.

## Canal de Iggy

En este repo Iggy aparece solo como **perfil Hermes** de modo pro (TRNXP/Camino). No hay bot, `@username` de Telegram, sala Matrix ni otro handle.

Por eso el script **no inventa un bot** y **no envía** a URUIRU (`@Unit1_agent_bot`), TranXp ni Hermesclaw.

El aviso sale cuando existe `IGGY_NOTIFY_CMD`: un comando que recibe el texto por stdin. Dato que falta: el canal real del chat de Iggy (token/chat de Telegram, sala Matrix, o el comando Hermes de ese perfil).

## Clave

La clave de gestión vive en el VPS, usuario `openclaw`:

`~/.credentials/openrouter-management.env`

El script lee `OPENROUTER_MANAGEMENT_KEY` (o `OPENROUTER_MANAGEMENT_API_KEY`, o la única variable del archivo). No imprime el valor. El archivo debe tener permisos `600`.

## Estado

`runtime/data/openrouter-credits/state.json` guarda el último `total_usage`, los umbrales ya avisados y los mensajes pendientes.

## Instalar en el VPS (usuario `openclaw`)

Sin pegar la clave. Tras fusionar el PR:

```bash
# Comprobar archivo y permisos, sin mostrar el contenido
test -f /home/openclaw/.credentials/openrouter-management.env && stat -c '%a %U %n' /home/openclaw/.credentials/openrouter-management.env
# Debe salir: 600 openclaw /home/openclaw/.credentials/openrouter-management.env
chmod 600 /home/openclaw/.credentials/openrouter-management.env

cd /home/openclaw/projects/ageNFT
git fetch origin
git checkout main
git pull origin main

cd runtime
npm run credits:watch:test
```

Hasta tener el canal de Iggy, un sondeo termina con código 3 y deja el aviso en el log. No envía a otro bot.

### systemd de usuario (recomendado)

```bash
mkdir -p /home/openclaw/.config/systemd/user
cp /home/openclaw/projects/ageNFT/runtime/systemd/openrouter-credits-watch.service /home/openclaw/.config/systemd/user/
cp /home/openclaw/projects/ageNFT/runtime/systemd/openrouter-credits-watch.timer /home/openclaw/.config/systemd/user/
# Cuando exista el canal real, añade en el service:
# Environment=IGGY_NOTIFY_CMD=...
systemctl --user daemon-reload
systemctl --user enable --now openrouter-credits-watch.timer
systemctl --user list-timers openrouter-credits-watch.timer
```

### cron (alternativa)

```bash
crontab -e
```

Añade:

```cron
*/5 * * * * cd /home/openclaw/projects/ageNFT/runtime && /usr/bin/node src/openrouter-credits-watch.mjs >> /home/openclaw/.local/state/openrouter-credits-watch.log 2>&1
```

Cuando exista el canal:

```cron
*/5 * * * * IGGY_NOTIFY_CMD='COMANDO_REAL_DE_IGGY' cd /home/openclaw/projects/ageNFT/runtime && /usr/bin/node src/openrouter-credits-watch.mjs >> /home/openclaw/.local/state/openrouter-credits-watch.log 2>&1
```

Sustituye `COMANDO_REAL_DE_IGGY` por el envío real. No uses el token de URUIRU ni el de TranXp.

## Qué avisa

- Cada vez que `total_usage` cruza un dólar entero (`$1`, `$2`, …).
- Cuando `total_credits - total_usage` baja de 10 y de 5.
- Si recargan y el restante vuelve a 10 o más / 5 o más, esos umbrales se rearman.
- El primer sondeo guarda la línea base y no reproduce dólares ya gastados. Si el restante ya está bajo 10 o 5, sí avisa.
