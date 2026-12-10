"""Server-side AGMARKNET / data.gov.in Mandi Price service for Flask (Render + Local)."""
import json
import logging
import os
import re
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import deque
from datetime import datetime, timezone

logger = logging.getLogger("krishimitra.mandi")

OGD_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"
OGD_BASE_URL = f"https://api.data.gov.in/resource/{OGD_RESOURCE_ID}"
MANDI_SOURCE_OFFICIAL = "AGMARKNET — Open Government Data Platform (data.gov.in)"
MANDI_SOURCE_GENERIC = "Open Government Data Platform (data.gov.in)"

CACHE_TTL_SECONDS = 15 * 60
RATE_WINDOW_SECONDS = 60
RATE_MAX_REQUESTS = 30
MAX_PARAM_LEN = 80
SAFE_FILTER_RE = re.compile(r"^[A-Za-z0-9\s.,()/&-]*$")

_lock = threading.Lock()
_cache: dict[str, tuple[float, dict]] = {}
_rate_buckets: dict[str, deque[float]] = {}


def sanitize_env_value(raw: str | None) -> str:
    return str(raw or "").strip().strip("'\"").strip()


def redact_secret(text: str, secret: str = "") -> str:
    out = re.sub(r"([?&]api-key=)[^&\s]+", r"\1[REDACTED]", str(text or ""), flags=re.IGNORECASE)
    if secret and len(secret) >= 6:
        out = out.replace(secret, "[REDACTED]")
    return out


def validate_mandi_params(args) -> tuple[dict | None, tuple[dict, int] | None]:
    filters = {}
    for key in ("state", "district", "commodity", "market"):
        val = str(args.get(key) or "").strip()
        if len(val) > MAX_PARAM_LEN or not SAFE_FILTER_RE.match(val):
            return None, (
                {
                    "ok": False,
                    "mode": "invalid_input",
                    "errorCode": "invalid_input",
                    "source": MANDI_SOURCE_GENERIC,
                    "message": f"Invalid '{key}' parameter.",
                    "records": [],
                },
                400,
            )
        filters[key] = val

    raw_limit = args.get("limit")
    if raw_limit is None or str(raw_limit).strip() == "":
        limit = 100
    else:
        lim_str = str(raw_limit).strip()
        if not lim_str.isdigit():
            return None, (
                {
                    "ok": False,
                    "mode": "invalid_input",
                    "errorCode": "invalid_input",
                    "source": MANDI_SOURCE_GENERIC,
                    "message": "Invalid 'limit' parameter (expected integer 10-200).",
                    "records": [],
                },
                400,
            )
        limit = min(200, max(10, int(lim_str)))

    filters["limit"] = limit
    return filters, None


def check_rate_limit(client_ip: str) -> tuple[bool, int]:
    now = time.monotonic()
    with _lock:
        bucket = _rate_buckets.get(client_ip)
        if bucket is None:
            bucket = deque()
            _rate_buckets[client_ip] = bucket
        while bucket and now - bucket[0] >= RATE_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= RATE_MAX_REQUESTS:
            retry_after = max(1, int(RATE_WINDOW_SECONDS - (now - bucket[0])) + 1)
            return False, retry_after
        bucket.append(now)
        if len(_rate_buckets) > 500:
            stale = [k for k, dq in _rate_buckets.items() if not dq or (now - dq[-1] >= RATE_WINDOW_SECONDS)]
            for k in stale:
                del _rate_buckets[k]
    return True, 0


def _to_number(value, default: float = 0.0) -> float:
    try:
        num = float(value)
        return num if num == num else default
    except (TypeError, ValueError):
        return default


def normalize_agmarknet_records(raw_data: dict | list) -> list[dict]:
    if isinstance(raw_data, dict):
        raw_list = raw_data.get("records") if isinstance(raw_data.get("records"), list) else []
    elif isinstance(raw_data, list):
        raw_list = raw_data
    else:
        raw_list = []

    records = []
    for idx, row in enumerate(raw_list):
        if not isinstance(row, dict):
            continue
        crop = str(row.get("commodity") or row.get("crop") or "").strip()
        modal_price = _to_number(row.get("modal_price", row.get("modalPrice", 0)))
        if not crop or modal_price <= 0:
            continue
        mandi_name = str(row.get("market") or row.get("mandi") or "").strip()
        records.append(
            {
                "id": f"ogd-{idx}-{mandi_name or idx}",
                "crop": crop,
                "variety": str(row.get("variety") or "Standard").strip(),
                "grade": str(row.get("grade") or "FAQ").strip(),
                "state": str(row.get("state") or "").strip(),
                "district": str(row.get("district") or "").strip(),
                "mandi": mandi_name,
                "minPrice": _to_number(row.get("min_price", row.get("minPrice", 0))),
                "maxPrice": _to_number(row.get("max_price", row.get("maxPrice", 0))),
                "modalPrice": modal_price,
                "unit": "₹/Quintal",
                "arrivalDate": str(row.get("arrival_date") or row.get("date") or "").strip(),
            }
        )
    return records


def _perform_https_get(url: str, timeout_s: float) -> tuple[int, str]:
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        url,
        method="GET",
        headers={
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "en-IN,en;q=0.9",
            "User-Agent": "KrishiMitraAI-Flask/1.0 (+https://krishimitra.ai)",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout_s, context=ctx) as resp:
        raw_bytes = resp.read()
        return int(resp.status), raw_bytes.decode("utf-8", errors="replace")


def fetch_mandi_prices(params: dict, api_key: str | None = None) -> tuple[dict, int]:
    key = sanitize_env_value(api_key if api_key is not None else os.getenv("DATA_GOV_API_KEY"))
    if not key:
        return (
            {
                "ok": False,
                "mode": "credentials_missing",
                "source": "Open Government Data Platform (data.gov.in AGMARKNET)",
                "message": (
                    "DATA_GOV_API_KEY is not configured on backend. "
                    "Upload an official AGMARKNET CSV or enter local APMC prices manually."
                ),
                "records": [],
            },
            200,
        )

    cache_key = f"{params['state']}|{params['district']}|{params['commodity']}|{params['market']}|{params['limit']}"
    now = time.monotonic()
    with _lock:
        cached_entry = _cache.get(cache_key)
        if cached_entry and (now - cached_entry[0]) < CACHE_TTL_SECONDS:
            payload = dict(cached_entry[1])
            payload["cached"] = True
            return payload, 200

    query: dict[str, str] = {
        "api-key": key,
        "format": "json",
        "limit": str(params["limit"]),
    }
    if params["state"]:
        query["filters[state]"] = params["state"]
    if params["district"]:
        query["filters[district]"] = params["district"]
    if params["commodity"]:
        query["filters[commodity]"] = params["commodity"]
    if params["market"]:
        query["filters[market]"] = params["market"]

    target_url = f"{OGD_BASE_URL}?{urllib.parse.urlencode(query)}"
    safe_target = (
        f"{OGD_BASE_URL}(keyLen={len(key)},state={params['state'] or 'all'},market={params['market'] or 'all'})"
    )

    last_http_status = None
    last_err_code = "NETWORK_ERROR"
    is_timeout = False

    for attempt, timeout_s in enumerate((10.0, 12.0), start=1):
        try:
            status, body_text = _perform_https_get(target_url, timeout_s=timeout_s)
            if 200 <= status < 300:
                parsed = json.loads(body_text or "{}")
                records = normalize_agmarknet_records(parsed)
                payload = {
                    "ok": True,
                    "cached": False,
                    "mode": "live_daily_mandi",
                    "source": MANDI_SOURCE_OFFICIAL,
                    "provider": "flask_agmarknet",
                    "updatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                    "note": "Reported daily APMC wholesale market prices (not real-time streaming).",
                    "records": records,
                }
                with _lock:
                    _cache[cache_key] = (time.monotonic(), payload)
                return payload, 200
            last_http_status = status
            logger.warning(
                "[mandi-api-flask] attempt=%s upstreamStatus=%s target=%s",
                attempt,
                status,
                safe_target,
            )
            if status not in (429, 500, 502, 503, 504):
                break
        except urllib.error.HTTPError as http_err:
            last_http_status = int(http_err.code)
            err_snippet = ""
            try:
                err_snippet = redact_secret(http_err.read(160).decode("utf-8", errors="replace"), key)
            except Exception:
                pass
            logger.warning(
                "[mandi-api-flask] attempt=%s httpStatus=%s target=%s detail=%s",
                attempt,
                last_http_status,
                safe_target,
                err_snippet,
            )
            if last_http_status not in (429, 500, 502, 503, 504):
                break
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as net_err:
            msg = str(getattr(net_err, "reason", net_err))
            is_timeout = isinstance(net_err, TimeoutError) or "timed out" in msg.lower()
            last_err_code = "ETIMEDOUT" if is_timeout else (type(net_err).__name__ or "NETWORK_ERROR")
            logger.warning(
                "[mandi-api-flask] attempt=%s errorCode=%s target=%s msg=%s",
                attempt,
                last_err_code,
                safe_target,
                redact_secret(msg, key),
            )

        if attempt == 1:
            time.sleep(0.35)

    if last_http_status is not None:
        return (
            {
                "ok": False,
                "mode": "upstream_error",
                "upstreamStatus": last_http_status,
                "source": MANDI_SOURCE_GENERIC,
                "message": f"Official market API returned HTTP {last_http_status}. Use CSV import or manual entry instead.",
                "records": [],
            },
            502,
        )

    return (
        {
            "ok": False,
            "mode": "timeout" if is_timeout else "network_error",
            "errorCode": last_err_code,
            "source": MANDI_SOURCE_GENERIC,
            "message": "Could not reach official mandi API right now. Upload CSV or enter local prices.",
            "records": [],
        },
        504,
    )
