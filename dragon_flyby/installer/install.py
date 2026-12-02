#!/usr/bin/env python3
"""Dragon Flyby installer.

Runs once each time the add-on starts:

1. Copies the dragon script into Home Assistant's ``www`` folder, which the
   frontend serves at ``/local/``.
2. Registers (or updates) a dashboard resource pointing at it, with the
   add-on options passed in the query string.

With ``enabled: false`` it does the reverse and removes both again.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import time
from urllib.parse import urlencode

from websockets.sync.client import connect

OPTIONS_FILE = os.environ.get("DRAGON_OPTIONS", "/data/options.json")
SOURCE_JS = os.environ.get("DRAGON_SOURCE", "/usr/share/dragon-flyby/dragon-flyby.js")
HA_CONFIG = os.environ.get("DRAGON_HA_CONFIG", "/homeassistant")
WS_URL = os.environ.get("DRAGON_WS_URL", "ws://supervisor/core/websocket")
TOKEN = os.environ.get("SUPERVISOR_TOKEN", "")
CONNECT_TIMEOUT = float(os.environ.get("DRAGON_CONNECT_TIMEOUT", "120"))

FOLDER = "dragon-flyby"
FILENAME = "dragon-flyby.js"
URL_PATH = f"/local/{FOLDER}/{FILENAME}"
MAX_DURATION = 10
DRAGONS = [
    "shadow", "spike", "ember", "moon", "boulder", "twinsnout", "fourwing", "sparkstorm", "shimmer",
    "hatchling", "rainweaver", "startail", "startaildrawing", "reddragon", "reddragondrawing",
    "treedragon", "treedragondrawing", "blizzardbones", "blizzardbonesdrawing",
]
HOLIDAYS = [
    "birthdays", "newyear", "valentines", "stpatricks", "lunarnewyear", "diwali",
    "eid", "diadelosmuertos", "easter", "halloween", "christmas",
]

DEFAULTS = {
    "enabled": True,
    "interval_minutes": 15,
    "duration_seconds": 5,
    "theme": "dragons",
    "unicorn_chance": 5,
    "dragons": list(DRAGONS),
    "size": "medium",
    "dashboards_only": True,
    "fly_on_load": False,
    "weather_entity": "auto",
    "auto_holidays": list(HOLIDAYS),
    "birthdays": [],
}


class CommandError(Exception):
    """Home Assistant answered a websocket command with an error."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.code = code


def log(message: str) -> None:
    print(f"[dragon-flyby] {message}", flush=True)


def load_options() -> dict:
    options = dict(DEFAULTS)
    try:
        with open(OPTIONS_FILE, encoding="utf-8") as handle:
            options.update(json.load(handle))
    except FileNotFoundError:
        log(f"No options file at {OPTIONS_FILE}, using defaults.")
    options["interval_minutes"] = max(1, int(options["interval_minutes"]))
    options["duration_seconds"] = min(MAX_DURATION, max(1, float(options["duration_seconds"])))
    options["unicorn_chance"] = min(25, max(0, int(options["unicorn_chance"])))
    # Dragons that may appear. None ticked means all of them.
    options["dragons"] = [d for d in options.get("dragons") or [] if d in DRAGONS]
    options["weather_entity"] = str(options.get("weather_entity") or "auto").strip() or "auto"
    options["auto_holidays"] = [h for h in options.get("auto_holidays") or [] if h in HOLIDAYS]
    options["birthdays"] = clean_birthdays(options.get("birthdays"))
    return options


def clean_birthdays(entries) -> list[dict]:
    """Keep birthdays with a name and a valid day and month."""
    people = []
    for entry in entries if isinstance(entries, list) else []:
        if not isinstance(entry, dict):
            continue
        name = str(entry.get("name") or "").strip()[:40]
        try:
            day, month = int(entry.get("day")), int(entry.get("month"))
        except (TypeError, ValueError):
            continue
        if not name or not 1 <= day <= 31 or not 1 <= month <= 12:
            continue
        person = {"name": name, "day": day, "month": month}
        try:
            if entry.get("year"):
                person["year"] = int(entry["year"])
        except (TypeError, ValueError):
            pass
        people.append(person)
    return people


def resource_url(options: dict, digest: str) -> str:
    duration = options["duration_seconds"]
    query = {
        "interval": options["interval_minutes"],
        "duration": int(duration) if float(duration).is_integer() else duration,
        "theme": options["theme"],
        "unicorn": options["unicorn_chance"],
        "size": options["size"],
        "dashboards": int(bool(options["dashboards_only"])),
        "onload": int(bool(options["fly_on_load"])),
        "weather": options["weather_entity"],
        "holidays": ",".join(options["auto_holidays"]),
    }
    if options["dragons"] and set(options["dragons"]) != set(DRAGONS):
        query["dragons"] = ",".join(options["dragons"])
    if options["birthdays"]:
        query["birthdays"] = json.dumps(options["birthdays"], separators=(",", ":"), ensure_ascii=False)
    query["v"] = digest
    return f"{URL_PATH}?{urlencode(query)}"


def install_file() -> tuple[str, bool]:
    """Copy the script into www. Returns (content hash, www folder was new)."""
    www = os.path.join(HA_CONFIG, "www")
    www_is_new = not os.path.isdir(www)
    target_dir = os.path.join(www, FOLDER)
    os.makedirs(target_dir, exist_ok=True)
    target = os.path.join(target_dir, FILENAME)
    shutil.copyfile(SOURCE_JS, target)
    with open(target, "rb") as handle:
        digest = hashlib.sha256(handle.read()).hexdigest()[:10]
    log(f"Copied dragon script to {target}")
    return digest, www_is_new


def remove_file() -> None:
    target_dir = os.path.join(HA_CONFIG, "www", FOLDER)
    if os.path.isdir(target_dir):
        shutil.rmtree(target_dir)
        log(f"Removed {target_dir}")


class HomeAssistant:
    """Minimal client for the Home Assistant websocket API."""

    def __init__(self, url: str, token: str, timeout: float) -> None:
        self._id = 0
        self._ws = self._connect(url, token, timeout)

    @staticmethod
    def _connect(url: str, token: str, timeout: float):
        deadline = time.monotonic() + timeout
        delay = 2.0
        while True:
            try:
                ws = connect(url, open_timeout=10, max_size=None)
                hello = json.loads(ws.recv(timeout=10))
                if hello.get("type") != "auth_required":
                    raise ConnectionError(f"unexpected greeting {hello}")
                ws.send(json.dumps({"type": "auth", "access_token": token}))
                reply = json.loads(ws.recv(timeout=10))
                if reply.get("type") != "auth_ok":
                    ws.close()
                    raise PermissionError(reply.get("message", "authentication failed"))
                return ws
            except PermissionError:
                raise
            except Exception as err:  # noqa: BLE001 - keep retrying until HA is up
                if time.monotonic() + delay > deadline:
                    raise ConnectionError(f"could not reach Home Assistant at {url}: {err}") from err
                log(f"Waiting for Home Assistant ({err})...")
                time.sleep(delay)
                delay = min(delay * 1.5, 15)

    def call(self, command: str, **data):
        self._id += 1
        msg_id = self._id
        self._ws.send(json.dumps({"id": msg_id, "type": command, **data}))
        while True:
            reply = json.loads(self._ws.recv(timeout=30))
            if reply.get("id") != msg_id or reply.get("type") != "result":
                continue
            if reply.get("success"):
                return reply.get("result")
            error = reply.get("error") or {}
            raise CommandError(error.get("code", "unknown"), error.get("message", ""))

    def close(self) -> None:
        self._ws.close()


def ours(resources: list[dict]) -> list[dict]:
    return [r for r in resources if str(r.get("url", "")).split("?")[0] == URL_PATH]


def sync_resource(ha: HomeAssistant, url: str) -> str:
    existing = ours(ha.call("lovelace/resources") or [])
    for extra in existing[1:]:
        ha.call("lovelace/resources/delete", resource_id=extra["id"])
    if not existing:
        ha.call("lovelace/resources/create", res_type="module", url=url)
        return "created"
    first = existing[0]
    if first.get("url") == url and first.get("type") == "module":
        return "unchanged"
    ha.call("lovelace/resources/update", resource_id=first["id"], res_type="module", url=url)
    return "updated"


def remove_resources(ha: HomeAssistant) -> int:
    existing = ours(ha.call("lovelace/resources") or [])
    for resource in existing:
        ha.call("lovelace/resources/delete", resource_id=resource["id"])
    return len(existing)


def manual_instructions(url: str) -> None:
    log("Could not register the dashboard resource automatically.")
    log("This happens when dashboard resources are managed in YAML.")
    log("Add this to the 'resources' list in your configuration and restart:")
    log(f"  - url: {url}")
    log("    type: module")


def main() -> int:
    options = load_options()
    enabled = bool(options["enabled"])

    url = None
    www_is_new = False
    if enabled:
        digest, www_is_new = install_file()
        url = resource_url(options, digest)

    try:
        ha = HomeAssistant(WS_URL, TOKEN, CONNECT_TIMEOUT)
    except (ConnectionError, PermissionError) as err:
        log(f"Error: {err}")
        if url:
            manual_instructions(url)
        return 1

    try:
        if enabled:
            action = sync_resource(ha, url)
            log(f"Dashboard resource {action}: {url}")
            log(
                f"Theme '{options['theme']}': a visitor every {options['interval_minutes']} min "
                f"for {options['duration_seconds']} s. Refresh open dashboards to apply changes."
            )
            if www_is_new:
                log(
                    "The 'www' folder was just created. Restart Home Assistant once "
                    "so it starts serving /local/ files, then refresh your dashboard."
                )
        else:
            removed = remove_resources(ha)
            remove_file()
            log(f"Dragon Flyby disabled, removed {removed} dashboard resource(s).")
    except CommandError as err:
        log(f"Home Assistant refused the request ({err}).")
        if url:
            manual_instructions(url)
        else:
            log(f"Remove the resource {URL_PATH} from your dashboard resources by hand.")
    finally:
        ha.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
