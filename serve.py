#!/usr/bin/env python3
"""Open the M 1000 RR configurator locally.

    python3 serve.py            (Windows: py serve.py)

Serves public/ on http://127.0.0.1:8000 (the next free port if 8000 is taken) and opens it in your browser.
Standard library only; nothing to install. Stop with Ctrl+C.

A local server is needed because browsers refuse to load the 3D model, its part data and the Draco decoder
from a page opened straight from disk (file://).

Options: --port N   --no-browser   --three (serve the repo root instead: the original three.js viewer)
"""
import argparse
import functools
import http.server
import os
import socket
import sys
import threading
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))

TYPES = {'.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.js': 'text/javascript',
         '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css'}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')   # a rebuilt model shows on reload
        super().end_headers()

    def log_message(self, fmt, *args):                  # quiet for successful requests
        pass

    def log_error(self, fmt, *args):                    # but report missing files and other failures
        sys.stderr.write('  %s: %s\n' % (self.path, fmt % args))


def free_port(start):
    for port in range(start, start + 50):
        with socket.socket() as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)   # as the server does: a just-stopped run's port is free
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    sys.exit('No free port between %d and %d.' % (start, start + 49))


def main():
    ap = argparse.ArgumentParser(description='Serve the configurator locally and open it in the browser.')
    ap.add_argument('--port', type=int, default=8000)
    ap.add_argument('--no-browser', action='store_true')
    ap.add_argument('--three', action='store_true', help='serve the repo root (three.js viewer) instead of public/')
    a = ap.parse_args()
    root = ROOT if a.three else os.path.join(ROOT, 'public')
    if not os.path.isfile(os.path.join(root, 'index.html')):
        sys.exit('Cannot find %s' % os.path.join(root, 'index.html'))
    if not a.three and not os.path.isfile(os.path.join(root, 'm1000rr.glb')):
        print('Note: public/m1000rr.glb is missing; build it with: bash build.sh')
    port = free_port(a.port)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=root))
    url = 'http://127.0.0.1:%d/' % port
    print('M 1000 RR configurator: %s   (Ctrl+C to stop)' % url)
    if not a.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')
    finally:
        srv.server_close()


if __name__ == '__main__':
    main()
