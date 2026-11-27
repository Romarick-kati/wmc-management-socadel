"""Local stand-in for the OpenStreetMap place service, used only for tests (no internet needed).
Run:  python mock_geocoder.py   (port 8099). Point .env at it: geocoder.baseUrl = 'http://127.0.0.1:8099/search'"""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs
KNOWN = {'akwa': ('4.0511', '9.7043'), 'bonanjo': ('4.0483', '9.6996'), 'bepanda': ('4.0716', '9.7394')}
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query).get('q', [''])[0].lower()
        hit = next((v for k, v in KNOWN.items() if k in q), None)
        body = json.dumps([{'lat': hit[0], 'lon': hit[1]}] if hit else []).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8099), H).serve_forever()
