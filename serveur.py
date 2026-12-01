"""Serveur local du Terminal GEK, sans cache (chaque rechargement montre la dernière version). Usage : python3 serveur.py [port]"""
import sys, http.server, functools, os

class SansCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *a):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 4410
os.chdir(os.path.dirname(os.path.abspath(__file__)))
print(f"Terminal GEK : http://127.0.0.1:{port}")
http.server.ThreadingHTTPServer(("127.0.0.1", port), SansCache).serve_forever()
