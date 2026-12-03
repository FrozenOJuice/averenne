"""Serve a built release and an isolated, loopback-only native browser test page."""
import argparse
import json
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

parser = argparse.ArgumentParser()
parser.add_argument("--port", type=int, default=4369)
parser.add_argument("--dist", type=Path, default=Path("dist"))
parser.add_argument("--results", type=Path, default=Path("docs/reviews/readiness"))
args = parser.parse_args()
args.results.mkdir(parents=True, exist_ok=True)
tools = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *pos, **kwargs):
        super().__init__(*pos, directory=str(args.dist), **kwargs)

    def translate_path(self, path):
        route = urlsplit(path).path
        if route in ("/__qa/native.html", "/__qa/journey.mjs", "/__qa/startup.js", "/__qa/context.html"):
            return str(tools / Path(route).name)
        return super().translate_path(path)

    def do_GET(self):
        route = urlsplit(self.path)
        if route.path == "/" and "startup" in parse_qs(route.query):
            # Install observers before the release entry module, only on this QA origin.
            data = (args.dist / "index.html").read_bytes().replace(
                b"<head>", b'<head><script src="/__qa/startup.js"></script>', 1)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def do_POST(self):
        route = urlsplit(self.path)
        client = parse_qs(route.query).get("client", [""])[0]
        length = self.headers.get("Content-Length") or ""
        size = int(length) if length.isdecimal() and len(length) < 6 else 0
        if (route.path != "/__qa/result" or not re.fullmatch("[a-z0-9_-]{1,32}", client)
                or not 0 < size < 16000 or self.headers.get("Origin") != f"http://127.0.0.1:{args.port}"):
            self.send_error(400)
            return
        try:
            result = json.loads(self.rfile.read(size))
        except (ValueError, UnicodeError):
            self.send_error(400)
            return
        if not isinstance(result, dict):
            self.send_error(400)
            return
        suffix = "" if result.get("ok") is True else "_failure"
        (args.results / f"native_{client}{suffix}.json").write_text(json.dumps(result, indent=2) + "\n")
        self.send_response(204)
        self.end_headers()


ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
