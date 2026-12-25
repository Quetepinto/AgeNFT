# Livepeer — media de Presencia URUIRU

> **Estado:** subproyecto lab · **2026-12-25**  
> Pieza: [`pieces/livepeer/`](../../pieces/livepeer/README.md)  
> Órgano: [`presence-optional.md`](presence-optional.md) (Bloque 4, opcional)  
> Research previo: [`../backups/livepeer-video-habitat.md`](../backups/livepeer-video-habitat.md)

---

## Qué es esta pieza

**Livepeer** es infra de **vídeo / inference GPU**. En AgeNFT se enchufa solo al órgano **Presencia** de **URUIRU** (Unit-Mainnet #1): generar o servir el **idle** de la cara (`presenceOrgan.idleMode: loop-video`).

El manifiesto ya admite ese modo. El schema del órgano no cambia con esta pieza.

| Superficie | Rol |
|------------|-----|
| Retrato `dapp/assets/unit-mainnet.png` | Fuente del job y fallback P0 |
| Clip idle (cuando exista) | `idleAsset` en loop |
| Doctor / dry-run | Verificar sin gastar |
| Hermes | Sigue siendo el cerebro de texto |
| TBA / x402 | Sigue pagando el cerebro en Base USDC |

---

## Límite (no negociable)

- Livepeer **no** es cerebro y **no** sustituye Hermes.
- Livepeer **no** es pago TBA / x402. Fees Livepeer = créditos Agent, o ETH/tickets en Arbitrum si hay gateway de red. **Otra economía.**
- Regenerar idle es **batch ocasional** pagado por el **owner**, no un gasto por turno de chat.
- Real-time (Cascade, Embody, live-video-to-video always-on) queda fuera del MVP: mata el presupuesto de ~5 USDC y no es el camino de esta pieza.
- Sin servicio, key, créditos o `budget.organs.presence` → **estático**. Nunca pantalla negra ni clip inventado.

---

## Degradación

```
loop-video (si hay idleAsset y el cliente puede reproducir)
    → estático PNG URUIRU
```

Igual que el resto de Presencia: cap agotado, DORMANT, hábitat marketplace o servicio caído bajan a P0.

---

## Estado de generate (lab)

Spike 2026-11-06: community gateway muerto; Studio 401 sin key; **sin MP4**.

Lab 2026-12-25 (`doctor` con red):

| Endpoint | Resultado |
|----------|-----------|
| `livepeer.studio` generate | **HTTP 410** — Studio retirado |
| `dream-gateway.livepeer.cloud` | TLS / sin HTTP útil |
| `agent.livepeer.org/api/mcp/creative` | **HTTP 401** — vivo, pide OAuth |

Hoy **no hay vídeo real**. Hace falta un camino Livepeer vivo + credencial del owner. Ver README de la pieza.

---

## Cómo probar

```bash
python3 pieces/livepeer/tools/livepeer.py doctor --offline
python3 pieces/livepeer/tools/livepeer.py doctor
python3 pieces/livepeer/tools/livepeer.py dry-run
```

CI: [`.github/workflows/livepeer-doctor.yml`](../../.github/workflows/livepeer-doctor.yml).

---

## Docs hermanos

| Doc | Tema |
|-----|------|
| [`presence-optional.md`](presence-optional.md) | Órgano Presencia |
| [`pieces-taxonomy.md`](pieces-taxonomy.md) | Dónde encaja |
| [`lab/next-steps.md`](lab/next-steps.md) | Bloque 4.4 idle |
| [`organ-service-tiers.md`](organ-service-tiers.md) | G/D/E |
