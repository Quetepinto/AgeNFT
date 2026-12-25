# Pieza `livepeer/v0` — media de Presencia URUIRU

> **Estado:** subproyecto lab · doctor/dry-run · **2026-12-25**  
> Órgano: **Presencia** (Bloque 4, opcional). Cara: **URUIRU**, Unit-Mainnet #1.  
> Diseño: [`docs/research/livepeer-presence.md`](../../docs/research/livepeer-presence.md) · Presencia: [`docs/research/presence-optional.md`](../../docs/research/presence-optional.md).

Livepeer entra aquí como **infra de media** para el idle / vídeo de la cara. El cerebro Hermes y la TBA no se sustituyen. Las fees de Livepeer son **otra economía** (créditos Agent, o ETH en Arbitrum si se opera gateway de red), distinta de USDC x402 en Base.

```
pieces/livepeer/
├── README.md
├── harness/SKILL.md
├── schema/presence-idle.schema.json
├── config/uruiru-idle.json      # retrato URUIRU → loop-video, fallback static
└── tools/livepeer.py            # doctor · dry-run · generate (opt-in, hoy bloqueado)
```

## Relación con Presencia URUIRU

| Capa | Qué hace Livepeer | Qué no hace |
|------|-------------------|-------------|
| Presencia P0 | Nada: PNG `dapp/assets/unit-mainnet.png` | No apaga el agente |
| Presencia P1 | Job `image-to-video` → clip idle (`idleMode: loop-video`) | No habla ni lip-sync |
| Sin presupuesto / servicio | Degradar a estático | No inventar un MP4 |
| Cerebro Hermes | — | No responde turnos |
| TBA / x402 | — | No paga el cerebro ni sale USDC de la TBA |

Si no hay clip, key, créditos o gateway, la ficha sigue mostrando el retrato estático. Un ageNFT quieto sigue siendo válido.

## Probar (sin API key)

```bash
python3 pieces/livepeer/tools/livepeer.py doctor --offline
python3 pieces/livepeer/tools/livepeer.py doctor
python3 pieces/livepeer/tools/livepeer.py dry-run
python3 pieces/livepeer/tools/livepeer.py generate
```

- `doctor --offline` valida config, retrato y límites. Sirve en CI. No pide key.
- `doctor` (con red) sondea Studio, community gateway y Agent MCP. Documenta bloqueos.
- `dry-run` describe el job y **no gasta**.
- `generate` sale **2** mientras no haya gateway vivo + credencial. **No inventa clip.**

Salida de clips: `pieces/livepeer/out/` (gitignored). Hoy no hay MP4.

## Qué está bloqueado hoy (2026-12-25)

| Camino | Estado |
|--------|--------|
| `LIVEPEER_API_KEY` de Studio | Studio **retirado** (HTTP 410). Aunque hubiera key, generate Studio no vive. |
| Community `dream-gateway.livepeer.cloud` | Sigue caído (TLS). Spike 2026-11-06 ya falló. |
| Livepeer Agent MCP `https://agent.livepeer.org/api/mcp/creative` | Vivo; **401** sin OAuth. Cuenta Google/GitHub + créditos. |
| Gateway propio (`LIVEPEER_GATEWAY_URL`) | No configurado. |

Para vídeo real hace falta: cuenta/credencial del owner en un camino Livepeer **vivo**, un job `image-to-video` (o equivalente Agent) sobre el PNG de URUIRU, revisión de calidad Gespenster, y colgar el MP4 como `idleAsset`. Hasta entonces: estático.

## Variables (runtime, nunca en manifiesto público)

| Variable | Uso |
|----------|-----|
| `LIVEPEER_API_KEY` / `LIVEPEER_STUDIO_API_KEY` | Legacy Studio; hoy el API responde 410 |
| `LIVEPEER_AGENT_TOKEN` | Bearer/OAuth de Agent (aún no cableado a generate) |
| `LIVEPEER_GATEWAY_URL` | Gateway propio con `POST …/image-to-video` |

## Relación con el cuerpo ageNFT

- Pieza de **media de Presencia**, no `capabilities` de movilidad ni órgano E1.
- Schema del manifiesto ya contempla `presenceOrgan.idleMode: loop-video`.
- Esta pieza **no** activa `organs.presence` en Unit-Mainnet ni cambia el contrato.
- Research previo: [`docs/backups/livepeer-video-habitat.md`](../../docs/backups/livepeer-video-habitat.md).

## Qué no es

- No es el cerebro ni un adapter Hermes.
- No es payer TBA / x402.
- No es Embody, Cascade ni stream always-on.
- No corre Orchestrator ni stake LPT.
