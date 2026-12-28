"""Fetches Postarr for the browser on this Raspberry Pi.

The browser opens http://127.0.0.1:8765. Each request goes on to Postarr with the
Cloudflare Access service token, so the token never enters the browser. If Postarr
can't be reached, the page says so and tries again until it can.
"""

import http.client
import json
import os
import ssl
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

POSTARR = "postarr.thescudders.org"
ADDRESS = ("127.0.0.1", 8765)
SEND = (
    "accept",
    "accept-encoding",
    "content-type",
    "sec-fetch-site",
    "user-agent",
    "x-tsr-redirect",
    "x-tsr-serverfn",
)
RETURN = (
    "cache-control",
    "content-encoding",
    "content-type",
    "x-tss-framed",
    "x-tss-raw",
    "x-tss-serialized",
)
WAITING = b"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="refresh" content="10"><title>Postarr</title>
<style>html{height:100%;background:#0b0e14;color:#aeb4c0;cursor:none;
font:32px sans-serif}body{height:100%;margin:0;display:grid;place-items:center}</style>
<p>Connecting to Postarr\xe2\x80\xa6</p></html>"""

token = json.loads(
    Path(os.environ["CREDENTIALS_DIRECTORY"], "cloudflare.json").read_text()
)
tls = ssl.create_default_context()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        # Only this Pi's browser, and not another site pointing a name at it.
        if self.headers.get("host") != "%s:%d" % ADDRESS:
            return self.answer(403, b"")
        headers = {k: self.headers[k] for k in SEND if self.headers.get(k)}
        headers["CF-Access-Client-Id"] = token["client_id"]
        headers["CF-Access-Client-Secret"] = token["client_secret"]
        upstream = http.client.HTTPSConnection(POSTARR, timeout=15, context=tls)
        try:
            upstream.request("GET", self.path, headers=headers)
            response = upstream.getresponse()
            status, body = response.status, response.read()
        except (OSError, http.client.HTTPException) as error:
            self.log_error("Postarr unreachable: %s", type(error).__name__)
            status, body = 502, b""
        finally:
            upstream.close()
        if self.path == "/" and status != 200:
            self.log_error("Postarr answered %d", status)
            return self.answer(200, WAITING, {"content-type": "text/html"})
        # A redirect here can only be a sign-in page the display can't use.
        if status == 502 or 300 <= status < 400:
            return self.answer(502, b"")
        kept = {k: response.headers[k] for k in RETURN if response.headers.get(k)}
        self.answer(status, body, kept)

    def answer(self, status, body, headers=None):
        self.send_response(status)
        for name, value in {"cache-control": "no-store", **(headers or {})}.items():
            self.send_header(name, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_request(self, *_):
        pass  # One request every five seconds would only wear out the card.


ThreadingHTTPServer(ADDRESS, Handler).serve_forever()
