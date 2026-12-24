#!/usr/bin/env python3
"""Serve the flip-board examples locally using Python 3.9 or newer."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


PAGES = {
    "incident": "index.html",
    "weather": "weather_board.html",
    "status": "status.html",
}


class LocalRequestHandler(SimpleHTTPRequestHandler):
    """Keep browser refreshes in sync with files being edited locally."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def port_number(value):
    try:
        port = int(value)
    except ValueError:
        raise argparse.ArgumentTypeError("port must be a number") from None
    if not 1 <= port <= 65535:
        raise argparse.ArgumentTypeError("port must be between 1 and 65535")
    return port


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1", help="bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=port_number, default=8000, help="HTTP port (default: 8000)")
    parser.add_argument("--page", choices=PAGES, default="incident", help="board to open (default: incident)")
    parser.add_argument("--no-browser", action="store_true", help="do not open a browser")
    args = parser.parse_args()

    project_dir = Path(__file__).resolve().parent
    handler = partial(LocalRequestHandler, directory=str(project_dir))
    try:
        server = ThreadingHTTPServer((args.host, args.port), handler)
    except (OSError, OverflowError) as error:
        parser.exit(1, f"Could not start server on {args.host}:{args.port}: {error}\n")

    browser_host = "127.0.0.1" if args.host == "0.0.0.0" else args.host
    url = f"http://{browser_host}:{args.port}/{PAGES[args.page]}"
    with server:
        print(f"Serving flip-board at {url}", flush=True)
        if args.host == "0.0.0.0":
            print(f"LAN access: http://<this-computer-LAN-IP>:{args.port}/{PAGES[args.page]}", flush=True)
        print("Press Ctrl+C to stop.", flush=True)
        if not args.no_browser:
            try:
                if not webbrowser.open(url):
                    print("Browser did not open; use the URL above.", flush=True)
            except webbrowser.Error as error:
                print(f"Browser did not open: {error}. Use the URL above.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
