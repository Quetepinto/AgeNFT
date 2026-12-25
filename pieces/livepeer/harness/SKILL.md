---
name: livepeer-presence
description: "Livepeer como infra de media de Presencia URUIRU: idle loop-video, degradación a estático. No cerebro, no TBA."
version: 0.1.0
author: ageNFT
license: MIT
platforms: [linux, macos]
metadata:
  hermes:
    tags: [livepeer, presence, uruiru, idle, ageNFT, bloque-4]
---

# Livepeer — media de Presencia (URUIRU)

Pieza **opcional** del órgano **Presencia** (Bloque 4). Genera o prepara el **vídeo idle** de la cara URUIRU (`presenceOrgan.idleMode: loop-video`). El cerebro Hermes y la TBA **no** se sustituyen.

## When to use

- Hay que comprobar si se puede regenerar el idle de URUIRU.
- El owner pide movimiento de la cara (P1) y hay que decidir loop-video vs PNG estático.
- Doctor / dry-run de la pieza Livepeer.

## Procedimiento

1. Ejecutar `python3 pieces/livepeer/tools/livepeer.py doctor` (no exige API key).
2. Si `generate` está **blocked** → dejar Presencia en **estático** (`dapp/assets/unit-mainnet.png`). No inventar clip.
3. `python3 pieces/livepeer/tools/livepeer.py dry-run` describe el job `image-to-video` sin gastar.
4. `generate` solo con opt-in explícito del owner **y** gateway/cuenta vivos. Hoy Studio está retirado y Agent pide OAuth: documentar el bloqueo.
5. Si hay MP4 real: colgarlo como `idleAsset` y poner `idleMode: loop-video`. Si el servicio cae: degradar a estático.

## Reglas duras

- Livepeer = **infra de media de Presencia**, no cerebro.
- Fees Livepeer ≠ tesorería TBA / x402 Base. Economía aparte; payer = owner.
- No cablear Livepeer a cada turno Hermes.
- No Embody / Cascade / live-video-to-video always-on en MVP.
- Sin presupuesto de Presencia o servicio caído → estático. Un ageNFT mudo y quieto sigue válido.

## Comandos

```bash
python3 pieces/livepeer/tools/livepeer.py doctor
python3 pieces/livepeer/tools/livepeer.py doctor --offline
python3 pieces/livepeer/tools/livepeer.py dry-run
python3 pieces/livepeer/tools/livepeer.py generate   # bloqueado sin gateway vivo; nunca finge clip
```
