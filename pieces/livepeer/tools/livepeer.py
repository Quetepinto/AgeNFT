#!/usr/bin/env python3
"""livepeer.py — doctor / dry-run de Livepeer para Presencia URUIRU.

Solo stdlib. No genera vídeo por defecto. No toca Hermes ni la TBA.
Si falta key, gateway o Studio está retirado, documenta el bloqueo y
degrada a PNG estático. Nunca inventa un clip.

Uso:
  livepeer.py doctor [--offline] [--json]
  livepeer.py dry-run [--json]
  livepeer.py generate          # opt-in; hoy bloqueado sin gateway vivo
"""
from __future__ import annotations

import json
import os
import ssl
import sys
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
PIECE = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(PIECE))
CONFIG_PATH = os.path.join(PIECE, "config", "uruiru-idle.json")
SCHEMA_PATH = os.path.join(PIECE, "schema", "presence-idle.schema.json")

STUDIO_GENERATE = "https://livepeer.studio/api/generate/image-to-video"
STUDIO_BETA = "https://livepeer.studio/api/beta/generate/image-to-video"
COMMUNITY_GATEWAY = "https://dream-gateway.livepeer.cloud/image-to-video"
AGENT_MCP = "https://agent.livepeer.org/api/mcp/creative"
UA = {"User-Agent": "agenft-livepeer-doctor/0.1"}


def load_json(path: str) -> Any:
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def png_info(path: str) -> dict[str, Any]:
    """Lee IHDR de un PNG sin Pillow."""
    with open(path, "rb") as fh:
        sig = fh.read(8)
        if sig != b"\x89PNG\r\n\x1a\n":
            return {"ok": False, "error": "no es PNG"}
        length = int.from_bytes(fh.read(4), "big")
        ctype = fh.read(4)
        if ctype != b"IHDR" or length < 8:
            return {"ok": False, "error": "IHDR ausente"}
        data = fh.read(length)
        w = int.from_bytes(data[0:4], "big")
        h = int.from_bytes(data[4:8], "big")
        return {"ok": True, "width": w, "height": h, "bytes": os.path.getsize(path)}


def key_status() -> dict[str, Any]:
    studio = bool(os.environ.get("LIVEPEER_API_KEY") or os.environ.get("LIVEPEER_STUDIO_API_KEY"))
    agent = bool(os.environ.get("LIVEPEER_AGENT_TOKEN"))
    gateway = os.environ.get("LIVEPEER_GATEWAY_URL") or ""
    return {
        "studioKeyPresent": studio,
        "agentTokenPresent": agent,
        "customGatewayUrl": gateway or None,
    }


def http_probe(url: str, method: str = "POST", body: bytes | None = None, timeout: int = 12) -> dict[str, Any]:
    req = Request(url, data=body, method=method, headers={**UA, "Accept": "application/json"})
    if body is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urlopen(req, timeout=timeout, context=ssl.create_default_context()) as resp:
            raw = resp.read(800)
            return {
                "ok": True,
                "http": resp.status,
                "body": raw.decode("utf-8", "replace")[:400],
            }
    except HTTPError as e:
        raw = e.read(800) if e.fp else b""
        return {
            "ok": False,
            "http": e.code,
            "body": raw.decode("utf-8", "replace")[:400],
        }
    except URLError as e:
        return {"ok": False, "http": None, "error": str(e.reason if getattr(e, "reason", None) else e)}
    except Exception as e:  # noqa: BLE001 — doctor debe reportar, no caer
        return {"ok": False, "http": None, "error": str(e)}


def local_checks(cfg: dict[str, Any]) -> list[dict[str, Any]]:
    checks: list[dict[str, Any]] = []
    schema = load_json(SCHEMA_PATH)
    required = schema.get("required") or []
    missing = [k for k in required if k not in cfg]
    checks.append({
        "id": "config",
        "ok": not missing and cfg.get("organ") == "presence" and cfg.get("character") == "URUIRU",
        "detail": "config uruiru-idle.json" if not missing else f"faltan campos: {missing}",
    })
    econ = cfg.get("economy") or {}
    checks.append({
        "id": "economy-limits",
        "ok": econ.get("countsAgainstTba") is False and econ.get("notX402") is True and econ.get("notHermes") is True,
        "detail": "Livepeer no cuenta TBA/x402 y no sustituye Hermes",
    })
    portrait = os.path.join(REPO, cfg["portrait"])
    if not os.path.isfile(portrait):
        checks.append({"id": "portrait", "ok": False, "detail": f"falta {cfg['portrait']}"})
    else:
        info = png_info(portrait)
        checks.append({
            "id": "portrait",
            "ok": bool(info.get("ok")),
            "detail": f"{cfg['portrait']} {info.get('width')}x{info.get('height')} {info.get('bytes')} bytes"
            if info.get("ok")
            else info.get("error"),
        })
    out_dir = os.path.join(REPO, cfg.get("outputDir") or "pieces/livepeer/out")
    clip = os.path.join(out_dir, "uruiru-idle.mp4")
    checks.append({
        "id": "idle-clip",
        "ok": True,
        "detail": "clip presente" if os.path.isfile(clip) else "sin clip — fallback static (esperado hasta generar)",
        "clipPresent": os.path.isfile(clip),
    })
    return checks


def probe_services() -> dict[str, Any]:
    studio = http_probe(STUDIO_GENERATE, body=b"")
    studio_beta = http_probe(STUDIO_BETA, body=b"")
    community = http_probe(COMMUNITY_GATEWAY, body=b"")
    mcp_body = json.dumps({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-03-26",
            "capabilities": {},
            "clientInfo": {"name": "agenft-livepeer-doctor", "version": "0.1"},
        },
    }).encode("utf-8")
    agent = http_probe(AGENT_MCP, body=mcp_body)
    return {
        "studio": studio,
        "studioBeta": studio_beta,
        "communityGateway": community,
        "agentMcp": agent,
    }


def classify_generate(keys: dict[str, Any], probes: dict[str, Any] | None) -> dict[str, Any]:
    reasons: list[str] = []
    studio_http = None
    if probes:
        studio_http = (probes.get("studio") or {}).get("http")
        if studio_http == 410:
            reasons.append("Livepeer Studio retirado (HTTP 410); una Studio key ya no abre generate.")
        community = probes.get("communityGateway") or {}
        if community.get("http") is None:
            reasons.append("Community gateway dream-gateway.livepeer.cloud no responde (TLS/red).")
        agent = probes.get("agentMcp") or {}
        if agent.get("http") == 401:
            reasons.append("Livepeer Agent MCP vivo pero exige OAuth/Bearer; sin token no hay generate.")
        elif agent.get("http") is None:
            reasons.append("Livepeer Agent MCP no alcanzable desde este host.")
    if not keys["studioKeyPresent"]:
        reasons.append("No hay LIVEPEER_API_KEY / LIVEPEER_STUDIO_API_KEY en el entorno.")
    if not keys["agentTokenPresent"]:
        reasons.append("No hay LIVEPEER_AGENT_TOKEN (OAuth Agent) en el entorno.")
    if keys["customGatewayUrl"]:
        reasons.append(
            "LIVEPEER_GATEWAY_URL está definido, pero generate sigue opt-in y no se dispara desde doctor."
        )
    else:
        reasons.append("No hay LIVEPEER_GATEWAY_URL de un gateway propio con image-to-video.")
    blocked = True
    return {
        "status": "blocked",
        "blocked": blocked,
        "fallback": "static",
        "idleModeIfClip": "loop-video",
        "reasons": reasons,
        "studioHttp": studio_http,
    }


def doctor(offline: bool) -> dict[str, Any]:
    cfg = load_json(CONFIG_PATH)
    checks = local_checks(cfg)
    keys = key_status()
    probes = None if offline else probe_services()
    generate = classify_generate(keys, probes)
    local_ok = all(c["ok"] for c in checks)
    return {
        "piece": "livepeer/v0",
        "organ": "presence",
        "character": cfg.get("character"),
        "unit": cfg.get("unit"),
        "offline": offline,
        "localOk": local_ok,
        "checks": checks,
        "keys": keys,
        "probes": probes,
        "generate": generate,
        "presence": {
            "currentFallback": "static",
            "portrait": cfg.get("portrait"),
            "idleModeTarget": cfg.get("idleModeTarget"),
        },
        "limits": {
            "notBrain": True,
            "notTbaX402": True,
            "hermesUntouched": True,
        },
    }


def dry_run() -> dict[str, Any]:
    cfg = load_json(CONFIG_PATH)
    keys = key_status()
    portrait = os.path.join(REPO, cfg["portrait"])
    info = png_info(portrait) if os.path.isfile(portrait) else {"ok": False}
    return {
        "action": "dry-run",
        "wouldCall": "image-to-video",
        "spend": False,
        "clipInvented": False,
        "job": {
            "portrait": cfg["portrait"],
            "portraitOk": bool(info.get("ok")),
            "width": cfg.get("width"),
            "height": cfg.get("height"),
            "fps": cfg.get("fps"),
            "modelId": cfg.get("modelId"),
            "promptHint": cfg.get("promptHint"),
            "legacyStudio": STUDIO_GENERATE,
            "legacyCommunity": COMMUNITY_GATEWAY,
            "currentAgentMcp": AGENT_MCP,
            "customGateway": keys["customGatewayUrl"],
        },
        "keys": keys,
        "ifBlocked": "Presencia muestra PNG estático; no se finge MP4.",
        "note": "dry-run no envía generate ni gasta créditos Livepeer.",
    }


def generate() -> dict[str, Any]:
    report = doctor(offline=False)
    report["action"] = "generate"
    report["generated"] = False
    report["clip"] = None
    report["message"] = (
        "Generate bloqueado. No se inventa clip. "
        "Hace falta un gateway Livepeer vivo con image-to-video y credencial del owner "
        "(Agent OAuth o gateway propio). Studio está retirado. "
        "Mientras tanto Presencia queda en estático."
    )
    return report


def print_doctor(report: dict[str, Any]) -> None:
    print(f"pieza {report['piece']} · órgano {report['organ']} · {report['character']} ({report['unit']})")
    print(f"local: {'OK' if report['localOk'] else 'FALLA'} · probe: {'offline' if report['offline'] else 'red'}")
    for c in report["checks"]:
        mark = "OK" if c["ok"] else "FALLA"
        print(f"  [{mark}] {c['id']}: {c['detail']}")
    keys = report["keys"]
    print(
        "keys: Studio={studio} AgentToken={agent} gateway={gw}".format(
            studio="sí" if keys["studioKeyPresent"] else "no",
            agent="sí" if keys["agentTokenPresent"] else "no",
            gw=keys["customGatewayUrl"] or "—",
        )
    )
    if report["probes"]:
        for name, p in report["probes"].items():
            http = p.get("http")
            extra = p.get("error") or (p.get("body") or "")[:80].replace("\n", " ")
            print(f"  probe {name}: http={http} {extra}")
    gen = report["generate"]
    print(f"generate: {gen['status']} → fallback Presencia = {gen['fallback']}")
    for r in gen["reasons"]:
        print(f"  · {r}")
    print("límites: no cerebro · no TBA/x402 · Hermes intacto")


def main(argv: list[str]) -> int:
    as_json = "--json" in argv
    offline = "--offline" in argv
    args = [a for a in argv if not a.startswith("--")]
    cmd = args[0] if args else "doctor"

    if cmd == "doctor":
        report = doctor(offline=offline)
        if as_json:
            print(json.dumps(report, ensure_ascii=False, indent=2))
        else:
            print_doctor(report)
        return 0 if report["localOk"] else 1

    if cmd == "dry-run":
        report = dry_run()
        if as_json:
            print(json.dumps(report, ensure_ascii=False, indent=2))
        else:
            print("dry-run image-to-video (sin gasto, sin clip inventado)")
            job = report["job"]
            print(f"  portrait: {job['portrait']} ok={job['portraitOk']}")
            print(f"  {job['width']}x{job['height']} @ {job['fps']} fps · {job['modelId']}")
            print(f"  Studio (legacy): {job['legacyStudio']}")
            print(f"  Agent MCP: {job['currentAgentMcp']}")
            print(f"  {report['ifBlocked']}")
        return 0 if report["job"]["portraitOk"] else 1

    if cmd == "generate":
        report = generate()
        if as_json:
            print(json.dumps(report, ensure_ascii=False, indent=2))
        else:
            print_doctor(report)
            print(report["message"])
        return 2

    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
