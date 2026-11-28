# TRNXP — roadmap de modos (València → mundo)

> Estado: **urbano + micromovilidad en pack** · 2026-11-28  
> Harness = procedimiento genérico · City Pack = verdad local. No mezclar.

## Ya en pack `valencia-es`

| Modo | Red pack | Live | Qué responde el bot básico |
|------|----------|------|----------------------------|
| Bus urbano | `emt` | TransitApp | Tablón ⚡ |
| Bus interurbano | `metrobus` | Softour | Tablón ⚡ |
| Cercanías | `renfe-c6` | RadarDeTrenes (+ stale/downstream) | Tablón ⚡ |
| Metro / tranvía FGV | `metrovalencia` | `null` | Líneas/corredores del pack + app oficial (sin inventar min) |
| Bici / Valenbisi / carril | `valenbisi` | `null` | Apps + notas; GBFS = fase siguiente |
| Taxi | `taxi-vlc` | `null` | Remitir app/parada; sin ETA inventado |
| Moto / e-scooter share | `moped-share-vlc` | `null` | Operadores variables → discovery + writeBack |
| Car-share / rent-a-car | `car-share-vlc` | `null` | Apps / mostradores; sin precios inventados |

Schema: modos `bike`, `bike-share`, `taxi`, `moped-share`, `car-share`, `car-rental`, `coach`, `air`, `rideshare`, `long-distance-rail`, `ferry`.

## Próximo (misma ciudad, adapters)

1. **GBFS** Valenbisi (o JCDecaux) → adapter `gbfs` + estaciones en pack.
2. **Metro FGV** — solo si aparece API usable (no scrapear HTML); discovery → `writeBack`.
3. **OSRM bicycle** en `tripProviders` para A→B en bici (infra OSM, no Valenbisi).

## Más adelante (interurbano / larga distancia)

| Modo schema | Fuentes candidatas (oficial-first) | Nota |
|-------------|--------------------------------------|------|
| `long-distance-rail` | Renfe / Adif / RadarDeTrenes regionales | Distinto de C6 urbano; no mezclar IDs |
| `coach` | ALSA / Avanza / estación de autobuses | GTFS o deep-link; sin scrapear |
| `air` | AENA / aerolíneas (estado vuelo) | Solo status oficial; no inventar puertas |
| `ferry` | Baleària / Trasmed / puertos | Horarios programados + incidencias RSS |
| `rideshare` | BlaBlaCar (API partner si hay) | Interurbano ≠ taxi local; red aparte en pack |

Cada modo nuevo = **entrada en el City Pack** (+ adapter en harness si hay feed). Otras ciudades copian el patrón; no hardcodear València en `mobility.py`.

## Reglas que no cambian

- Sin live → listar pack + fuentes; **no** aconsejar «coge este» sin pedirlo.
- Sin scrapear mapas HTML en el bot básico.
- Sistema vs localidad: IDs, `lines`, `downstream`, operadores solo en el pack.
