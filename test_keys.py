#!/usr/bin/env python3
"""
Throwaway connectivity test for the four data API keys in .env.

Makes one minimal request per API and prints the raw response body exactly
as returned. Nothing is parsed or summarized -- the point is to see what the
server actually said.

Endpoint formats verified against current official docs on 2026-08-07:
  Census    https://api.census.gov/data/2024/acs/acs5  (2024 = latest acs5
            vintage per api.census.gov/data.json; SLDU geography requires
            an `in=state:` clause per the dataset's geography.json)
  OpenStates https://v3.openstates.org/openapi.json -- /people takes
            page/per_page (NOT limit/offset, which the prose docs show)
            and accepts the key via the X-API-KEY header
  BLS       https://api.bls.gov/publicAPI/v2/timeseries/data/ -- POST,
            Content-Type: application/json, key as `registrationkey`
  BEA       https://apps.bea.gov/api/data/ -- GetParameterList is the
            smallest valid Regional call (BEA API User Guide, Apr 2026)

Usage:  python3 test_keys.py
"""

import json
import os
import sys

import requests

ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
# Open States has been observed taking ~60s to answer. A tight timeout here
# produces a false FAIL that looks like an auth problem, so keep this generous.
TIMEOUT = 120


def load_env(path):
    """Minimal .env reader -- no dependency on python-dotenv."""
    if not os.path.exists(path):
        sys.exit("FATAL: no .env found at {}".format(path))
    env = {}
    with open(path, "r", encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            env[key.strip()] = val.strip().strip("'\"")
    return env


ENV = load_env(ENV_PATH)


def key(name):
    val = ENV.get(name, "")
    if not val:
        sys.exit("FATAL: {} missing or empty in .env".format(name))
    return val


def redact(text):
    """Strip every key value out of anything we print."""
    for k, v in ENV.items():
        if v and len(v) > 6:
            text = text.replace(v, "<{}>".format(k))
    return text


def banner(name, detail):
    print("\n" + "=" * 72)
    print(name)
    print("=" * 72)
    print(redact(detail))
    print("-" * 72)


def emit(resp):
    """Print status + raw body verbatim.

    Returns True only for HTTP 200. NOTE: all four of these APIs can return
    200 on an auth failure, so callers must additionally inspect the body --
    HTTP status alone is not a verdict.
    """
    print("HTTP {} {}".format(resp.status_code, resp.reason))
    print("--- RAW RESPONSE ---")
    print(redact(resp.text))
    print("--- END RAW RESPONSE ---")
    return resp.status_code == 200


results = {}


# ----------------------------------------------------------------- CENSUS ---
# ACS 5-year detailed tables, 2024 vintage (latest available).
# B01003_001E = Total Population. Texas = state FIPS 48.
# SLDU wildcard requires the `in=state:48` qualifier.
def test_census():
    url = "https://api.census.gov/data/2024/acs/acs5"
    params = {
        "get": "NAME,B01003_001E",
        "for": "state legislative district (upper chamber):*",
        "in": "state:48",
        "key": key("CENSUS_API_KEY"),
    }
    banner("CENSUS -- ACS 5-Year Detailed Tables (2024), B01003_001E, TX SLDU",
           "GET {}?get={}&for={}&in={}&key=<CENSUS_API_KEY>".format(
               url, params["get"], params["for"], params["in"]))
    try:
        r = requests.get(url, params=params, timeout=TIMEOUT)
    except Exception as exc:
        print("REQUEST FAILED: {}".format(exc))
        return False
    ok = emit(r)
    # Census serves an HTML "Invalid Key" page with HTTP 200 on auth failure.
    # A real answer is JSON: [[header...], [row...], ...]
    if ok:
        try:
            body = r.json()
            return isinstance(body, list) and len(body) > 1
        except ValueError:
            return False
    return ok


# ------------------------------------------------------------- OPENSTATES ---
# v3 /people, Texas jurisdiction, first result only.
def test_openstates():
    url = "https://v3.openstates.org/people"
    params = {"jurisdiction": "tx", "page": 1, "per_page": 1}
    headers = {"X-API-KEY": key("OPENSTATES_API_KEY")}
    banner("OPEN STATES -- v3 /people, jurisdiction=tx, first result",
           "GET {}?jurisdiction=tx&page=1&per_page=1\n"
           "Header: X-API-KEY: <OPENSTATES_API_KEY>".format(url))
    try:
        r = requests.get(url, params=params, headers=headers, timeout=TIMEOUT)
    except Exception as exc:
        print("REQUEST FAILED: {}".format(exc))
        return False
    return emit(r)


# -------------------------------------------------------------------- BLS ---
# Public Data API v2, POST. SMS48000000000000001 = CES State & Area:
# seasonally adjusted, Texas (48), statewide, total nonfarm, all employees.
def test_bls():
    url = "https://api.bls.gov/publicAPI/v2/timeseries/data/"
    payload = {
        "seriesid": ["SMS48000000000000001"],
        "startyear": "2025",
        "endyear": "2025",
        "registrationkey": key("BLS_API_KEY"),
    }
    shown = dict(payload, registrationkey="<BLS_API_KEY>")
    banner("BLS -- Public Data API v2, CES series SMS48000000000000001 (TX total nonfarm)",
           "POST {}\nContent-Type: application/json\nBody: {}".format(
               url, json.dumps(shown)))
    try:
        r = requests.post(url, data=json.dumps(payload),
                          headers={"Content-Type": "application/json"},
                          timeout=TIMEOUT)
    except Exception as exc:
        print("REQUEST FAILED: {}".format(exc))
        return False
    ok = emit(r)
    # BLS returns HTTP 200 even when auth fails; the real verdict is `status`.
    if ok:
        try:
            body = r.json()
            if body.get("status") != "REQUEST_SUCCEEDED":
                return False
            if not body.get("Results", {}).get("series", [{}])[0].get("data"):
                return False
        except Exception:
            return False
    return ok


# -------------------------------------------------------------------- BEA ---
# Regional dataset, GetParameterList -- the smallest valid Regional call.
def test_bea():
    url = "https://apps.bea.gov/api/data/"
    params = {
        "UserID": key("BEA_API_KEY"),
        "method": "GetParameterList",
        "datasetname": "Regional",
        "ResultFormat": "JSON",
    }
    banner("BEA -- Regional dataset, GetParameterList",
           "GET {}?UserID=<BEA_API_KEY>&method=GetParameterList"
           "&datasetname=Regional&ResultFormat=JSON".format(url))
    try:
        r = requests.get(url, params=params, timeout=TIMEOUT)
    except Exception as exc:
        print("REQUEST FAILED: {}".format(exc))
        return False
    ok = emit(r)
    # BEA returns HTTP 200 with an Error node when the key is bad. The node
    # sits at BEAAPI.Results.Error for GetParameterList, but BEA also emits
    # BEAAPI.Error for some malformed requests -- check both.
    if ok:
        try:
            api = r.json().get("BEAAPI", {})
            if "Error" in api:
                return False
            results = api.get("Results", {})
            if isinstance(results, dict) and "Error" in results:
                return False
            return bool(results)
        except ValueError:
            return False
    return ok


# --------------------------------------------------------------- PREFLIGHT ---
# Local sanity check before any network call: which .env is actually in use,
# whether a competing .env exists, and the shape of each key. Only the first
# and last 3 characters of a key are ever shown.

# (expected_length, description) -- None means we have no verified spec.
EXPECTED_SHAPE = {
    "CENSUS_API_KEY": (40, "40-char lowercase hex"),
    "OPENSTATES_API_KEY": (36, "36-char UUID"),
    "BLS_API_KEY": (32, "32-char hex"),
    "BEA_API_KEY": (36, "36-char UUID"),
    "LEGISCAN_API_KEY": (None, "not used by this script"),
}


def mask(val):
    """first3...last3. Never reveals the middle."""
    if not val:
        return "(empty)"
    # Below 8 chars the two windows would overlap and expose the whole value.
    if len(val) < 8:
        if len(set(val.lower())) == 1:
            return "{} (placeholder, shown in full -- not a secret)".format(val)
        return "(too short to mask safely -- withheld)"
    return "{}...{}".format(val[:3], val[-3:])


def find_other_envs(root, active):
    hits = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames
                       if d not in (".git", "node_modules", "__pycache__",
                                    ".next", "venv", ".venv")]
        for fn in filenames:
            if fn == ".env" or fn.startswith(".env."):
                full = os.path.abspath(os.path.join(dirpath, fn))
                if full != active:
                    hits.append(full)
    return hits


PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))

print("=" * 72)
print("PREFLIGHT")
print("=" * 72)
print("Reading .env from: {}".format(ENV_PATH))
print("  exists: {}   size: {} bytes".format(
    os.path.exists(ENV_PATH),
    os.path.getsize(ENV_PATH) if os.path.exists(ENV_PATH) else "n/a"))

others = find_other_envs(PROJECT_ROOT, ENV_PATH)
if others:
    print("\nOTHER .env FILES FOUND (not read by this script):")
    for o in others:
        print("  {}".format(o))
else:
    print("\nOther .env files in project: NONE -- this is the only one.")

print("\nKeys in .env ({} total):".format(len(ENV)))
print("  {:<22} {:>6}  {:<24} {}".format("NAME", "LENGTH", "MASKED", "SHAPE"))
print("  " + "-" * 78)
for name in ["CENSUS_API_KEY", "OPENSTATES_API_KEY", "BLS_API_KEY",
             "BEA_API_KEY", "LEGISCAN_API_KEY"]:
    val = ENV.get(name, "")
    explen, desc = EXPECTED_SHAPE.get(name, (None, ""))
    if not val:
        note = "MISSING from .env"
    elif len(set(val.lower())) == 1:
        note = "PLACEHOLDER -- repeated char, never filled in"
    elif explen is None:
        note = desc
    elif len(val) != explen:
        note = "WRONG LENGTH -- expected {} ({})".format(explen, desc)
    else:
        note = "OK ({})".format(desc)
    print("  {:<22} {:>6}  {:<24} {}".format(
        name, len(val), mask(val), note))

# Any key present in .env that we did not expect.
extra = [k for k in ENV if k not in EXPECTED_SHAPE]
if extra:
    print("\n  Unrecognized keys present: {}".format(", ".join(sorted(extra))))

for label, fn in [("CENSUS", test_census),
                  ("OPEN STATES", test_openstates),
                  ("BLS", test_bls),
                  ("BEA", test_bea)]:
    results[label] = fn()

print("\n" + "=" * 72)
print("SUMMARY")
print("=" * 72)
for label in ["CENSUS", "OPEN STATES", "BLS", "BEA"]:
    print("{:<12} {}".format(label, "PASS" if results[label] else "FAIL"))
