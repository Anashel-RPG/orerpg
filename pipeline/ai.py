"""How the map pipeline talks to a model. Standard library only. Portraits go through server/ai.mjs.

Settings come from the environment, then from the .env file at the root (or the file named by ORRERY_ENV):
  OPENROUTER_API_KEY  an OpenRouter key, sent to openrouter.ai
  OPENAI_API_KEY      an OpenAI key, sent to api.openai.com. Used first when both are there
  OPENAI_BASE_URL     optional: another address that speaks the same API
  AI_GATEWAY_TOKEN    optional: a Cloudflare AI Gateway token, used with OPENAI_BASE_URL in place of a key
  ORRERY_TEXT_MODEL   optional, default gpt-6-astra
  ORRERY_IMAGE_MODEL  optional, default gpt-image-2.6-sunburst
No key, no call. A key is never printed and never written anywhere."""

import base64, json, os, ssl, sys, time, urllib.error, urllib.request, uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAMES = (
    "OPENAI_API_KEY",
    "OPENROUTER_API_KEY",
    "OPENAI_BASE_URL",
    "AI_GATEWAY_TOKEN",
    "ORRERY_TEXT_MODEL",
    "ORRERY_IMAGE_MODEL",
    "BLENDER",
    "ORRERY_RENDER",
    "ORRERY_DEVICE",
)
# Dollars for a million tokens, from OpenAI's price pages, read on 23 December 2026. Used for the estimate in reports only.
PRICE = dict(text_in=10, text_out=50, image_text=5, image_in=8, image_out=30)


ROUTER = "https://openrouter.ai/api/v1"


def settings():
    v = {}
    f = Path(os.environ.get("ORRERY_ENV") or ROOT / ".env")
    if f.is_file():
        for line in f.read_text(encoding="utf-8").splitlines():
            k, eq, x = line.partition("=")
            if eq and k.strip() in NAMES:
                v[k.strip()] = x.strip().strip("\"'")
    v.update({k: os.environ[k] for k in NAMES if os.environ.get(k)})
    return {k: x for k, x in v.items() if x}


def door():
    """The address and the headers, or a clear stop when there is no key."""
    s = settings()
    base = s.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    if not base.startswith("https://"):
        sys.exit("OPENAI_BASE_URL must start with https://")
    if s.get("AI_GATEWAY_TOKEN") and "OPENAI_BASE_URL" in s:
        return base, {
            "cf-aig-authorization": "Bearer " + s["AI_GATEWAY_TOKEN"],
            "cf-aig-collect-log-payload": "false",
            "cf-aig-skip-cache": "true",
        }
    if s.get("OPENAI_API_KEY"):
        return base, {"Authorization": "Bearer " + s["OPENAI_API_KEY"]}
    if s.get("OPENROUTER_API_KEY"):
        return ROUTER, {"Authorization": "Bearer " + s["OPENROUTER_API_KEY"]}
    sys.exit("No key. Connect OpenRouter in the app, or write a key in the .env file.")


def ready():
    s = settings()
    return bool(
        s.get("OPENAI_API_KEY")
        or s.get("OPENROUTER_API_KEY")
        or (s.get("AI_GATEWAY_TOKEN") and s.get("OPENAI_BASE_URL"))
    )


def _model(kind, name):
    """OpenRouter names a model by its maker first, and has its own word for gpt-5.6."""
    m = settings().get(kind, name)
    if door()[0] != ROUTER or "/" in m:
        return m
    return "openai/" + {"gpt-5.6": "gpt-5.6-sol"}.get(m, m)


def _trust():
    """Blender's own Python knows no certificates on some computers, and brings certifi for that."""
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def _send(path, body, kind, seconds):
    base, head = door()
    who = "OpenRouter" if base == ROUTER else "OpenAI"
    q = urllib.request.Request(base + path, body, {**head, "Content-Type": kind, "User-Agent": "orerpg/1.0"})
    try:
        with urllib.request.urlopen(q, timeout=seconds, context=_trust()) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        t = e.read().decode("utf-8", "replace")
        try:
            t = json.loads(t)["error"]["message"]
        except Exception:
            t = t[:300]
        sys.exit(f"{who} answered {e.code}: {t}")
    except (urllib.error.URLError, TimeoutError) as e:
        sys.exit(f"{who} could not be reached: {e}")


def _count(what, model, dollars, seconds, usage):
    f = Path(os.environ.get("ORRERY_USAGE") or ROOT / "data/usage.jsonl")
    f.parent.mkdir(parents=True, exist_ok=True)
    with open(f, "a", encoding="utf-8") as h:
        h.write(
            json.dumps(dict(what=what, model=model, dollars=round(dollars, 4), seconds=round(seconds), usage=usage))
            + "\n"
        )


def words_cost(u):
    """OpenAI stores the start of a question: it costs a quarter more to store, and a tenth to read again."""
    d = u.get("prompt_tokens_details") or {}
    stored, again = d.get("cache_write_tokens") or 0, d.get("cached_tokens") or 0
    plain = u["prompt_tokens"] - stored - again
    return ((plain + 1.25 * stored + 0.1 * again) * PRICE["text_in"] + u["completion_tokens"] * PRICE["text_out"]) / 1e6


def ask(what, words, picture, schema):
    """One question about one JPEG picture. The answer follows the schema."""
    t, model = time.time(), _model("ORRERY_TEXT_MODEL", "gpt-6-astra")
    r = _send(
        "/chat/completions",
        json.dumps(
            dict(
                model=model,
                messages=[
                    dict(
                        role="user",
                        content=[
                            dict(type="text", text=words),
                            dict(
                                type="image_url",
                                image_url=dict(
                                    url="data:image/jpeg;base64," + base64.b64encode(picture).decode(), detail="high"
                                ),
                            ),
                        ],
                    )
                ],
                response_format=dict(type="json_schema", json_schema=dict(name="answer", strict=True, schema=schema)),
            )
        ).encode(),
        "application/json",
        280,
    )
    u = r["usage"]
    _count(
        what,
        r["model"],
        u["cost"] if "cost" in u else words_cost(u),
        time.time() - t,
        u,
    )
    m = r["choices"][0]["message"]
    if not m.get("content"):
        sys.exit("The model gave no answer: " + str(m.get("refusal") or r["choices"][0].get("finish_reason")))
    return json.loads(m["content"])


def paint(what, words, pictures, size, out):
    """One picture from words and reference pictures (JPEG files). Writes a JPEG at out."""
    t, model = time.time(), _model("ORRERY_IMAGE_MODEL", "gpt-image-2.6-sunburst")
    if door()[0] == ROUTER:
        r = _send(
            "/images",
            json.dumps(
                dict(
                    model=model,
                    prompt=words,
                    size=size,
                    quality="high",
                    n=1,
                    output_format="jpeg",
                    input_references=[
                        dict(
                            type="image_url",
                            image_url=dict(
                                url="data:image/jpeg;base64," + base64.b64encode(Path(p).read_bytes()).decode()
                            ),
                        )
                        for p in pictures
                    ],
                )
            ).encode(),
            "application/json",
            400,
        )
        Path(out).write_bytes(base64.b64decode(r["data"][0]["b64_json"]))
        u = r.get("usage") or {}
        return _count(what, model, u.get("cost") or 0, time.time() - t, u)
    b, parts = uuid.uuid4().hex, []
    for k, v in dict(model=model, prompt=words, size=size, quality="high", n="1", output_format="jpeg").items():
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for i, p in enumerate(pictures):
        parts.append(
            f'--{b}\r\nContent-Disposition: form-data; name="image[]"; filename="{i}.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'.encode()
            + Path(p).read_bytes()
            + b"\r\n"
        )
    r = _send("/images/edits", b"".join(parts) + f"--{b}--\r\n".encode(), "multipart/form-data; boundary=" + b, 400)
    Path(out).write_bytes(base64.b64decode(r["data"][0]["b64_json"]))
    u = r.get("usage") or {}
    d = u.get("input_tokens_details") or {}
    _count(
        what,
        model,
        (
            d.get("text_tokens", 0) * PRICE["image_text"]
            + d.get("image_tokens", 0) * PRICE["image_in"]
            + u.get("output_tokens", 0) * PRICE["image_out"]
        )
        / 1e6,
        time.time() - t,
        u,
    )
