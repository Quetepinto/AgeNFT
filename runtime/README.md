# ageNFT runtime — Fase 1 (mínimo)

Un turno completo: **manifiesto → preload context/memory → cerebro → autowrite**.

## ¿Necesito USDC?

| Modo | USDC | Comando |
|------|------|---------|
| **Probe (default)** | **No** | `npm run once` — tx402 responde 402, memoria local igual se escribe |
| **Pago real** | **Sí** — Base **mainnet**, centimos | `npm run once:pay` + `VALIDATION_PRIVATE_KEY` |

El pago Fase 1 usa wallet **EOA de prueba**, no la TBA aún (soberanía TBA = Fase 2).

## Setup

```bash
cd runtime
npm install
```

## Presupuesto (Reflejos)

Antes de cada inferencia, el runtime comprueba caps del manifiesto (`budget.organs.brain`, `global.perDayUsdHardCap`).

```bash
npm run budget
npm run once:pay    # registra gasto real (delta USDC wallet)
```

Si supera el límite → **DORMANT** (exit 2). Bypass lab: `--force`.

Ledger: `runtime/data/unit-1/budget/ledger.json`

## Memoria offchain (Fase 2.1)

Tras cada turno la memoria vive en `data/unit-1/memory/`. Sync offchain:

> **Protocolo vs pin:** [`docs/research/memory-storage-layers.md`](../docs/research/memory-storage-layers.md)  
> **Wiring operativo:** [`docs/research/lab/runtime-wiring.md`](../docs/research/lab/runtime-wiring.md)

```bash
npm run wiring:show
npm run wiring:apply    # desde .cursor/lab-inbox/wiring-draft.json
npm run lab:bridge      # Lab Studio → inbox (8799)
npm run memory:sync
npm run memory:restart-test
npm run once:pay:sync
```

| Provider Lab Studio | Runtime | Qué hace |
|---------------------|---------|----------|
| `toju-ipfs` | `toju` / `auto` | Upload x402 → CID → gateways IPFS |
| `kubo-ipfs` | kubo local + pointer `ipfs://` | Self-host — probado jul-2026 |
| `lab-local` | `lab-local` | `memory-remote/capsule.json` (sin IPFS) |

Cápsula: `agenft-memory-capsule/v1` en IPFS o `memory-remote/capsule.json` (lab).  
Pointer: `data/unit-1/memory/remote-pointer.json`

> **Nota jul-2026:** toju `/upload/agent` devuelve 402 incluso con `PAYMENT-SIGNATURE` válido (tx402.ai sí funciona). El runtime usa fallback lab-local hasta que toju corrija el API. **kubo + IPFS** funciona como alternativa de lab.

## Uso

```bash
# Sin USDC — valida pipeline + probe tx402
npm run once

# Mensaje custom
AGENFT_USER_MESSAGE="¿Qué es una TBA?" npm run once

# Con pago real (~0.001–0.01 USDC en Base mainnet)
export VALIDATION_PRIVATE_KEY=0x...
npm run once:pay
```

Manifiesto por defecto: `docs/manifest/examples/unit-1-lab.json`

Context pack: `runtime/pack/unit-1/{soul,skills}.md`  
Memoria auto: `runtime/data/unit-1/memory/` (gitignored)

## Flujo

```
ManifestLoader → preload soul/skills + L0/L1
              → inferBrain (tx402 probe o --pay)
              → autowrite delta + latest.json
```

Ver [`docs/architecture/memory-context-strategy.md`](../docs/architecture/memory-context-strategy.md).

## Hermes (Fase 2.4)

Motor gateway + skill `agenft-core`. El cerebro ageNFT **no** es el LLM de Hermes.

```bash
npm run hermes:turn -- "mensaje"      # probe
npm run hermes:turn:pay -- --plain "mensaje"
npm run hermes:doctor
npm run hermes:install   # skill + cron 15m en ~/.hermes
npm run hermes:verify
```

Detalle: [`hermes/README.md`](hermes/README.md)

## Crédito OpenRouter → chat Matrix de Iggy

Sondeo de `GET /api/v1/credits` (no gasta saldo). El aviso va por Matrix a la cuenta `@hermesclaw:bo5bvc.duckdns.org` (displayname Iggy). Lee `MATRIX_ACCESS_TOKEN` y `MATRIX_HOME_ROOM` de `~/.hermes/.env`. Instalación: [`docs/openrouter-credits-watch.md`](../docs/openrouter-credits-watch.md).

```bash
npm run credits:watch:test
npm run credits:watch
```
