"""Serves every write-up on this machine, with a home page that lists them all.

A project counts if its docs/ folder holds this skill's assets. Its pages are at
/<project>/<topic>/, and the skill's own examples are at /examples/. The home page is
built from the pages on disk at each visit, so there is no list to keep up to date.
"""

import argparse
import io
import re
import socket
import subprocess
import sys
from html import escape
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import BinaryIO
from urllib.parse import quote, unquote, urlsplit

SKILL = Path(__file__).resolve().parent.parent

HOME = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Write-ups on {machine}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/assets/tufte.css">
<link rel="stylesheet" href="/assets/textbook.css">
<style>
h1 span {{ white-space: nowrap; }}
li:not(:first-child) {{ margin-top: 1rem; }}
small {{ display: block; font-size: 1.1rem; line-height: 1.5; color: var(--ink-2); }}
small a {{ padding: 0.4rem 0; /* easier to tap */ }}
</style>
</head>
<body>
<article class="index">
<h1>Write-ups on <span>{machine}</span></h1>
<p class="subtitle">New pages appear here by themselves</p>
{sections}
</article>
</body>
</html>
"""


def find_projects(root: Path) -> dict[str, Path]:
    """The docs folder of each project with write-ups, by the project's name."""
    styles = root.glob("*/docs/assets/textbook.css")
    return {css.parents[2].name: css.parents[1] for css in styles}


def find_pages(docs: Path) -> list[Path]:
    """Every page in a docs folder except its index, the latest change first."""
    pages = [page for page in docs.rglob("index.html") if page.parent != docs]
    return sorted(pages, key=lambda page: page.stat().st_mtime, reverse=True)


def list_page(page: Path, address: str) -> str:
    """A list item with what the page says about itself, and its other editions."""
    html = page.read_text(errors="replace")

    def find(pattern: str) -> str:
        found = re.search(pattern, html, re.DOTALL)
        return found[1].strip() if found else ""

    title = find(r"<title>(.*?)</title>") or escape(page.parent.name)
    stop = "" if title.endswith(("?", "!", ".")) else "."
    description = find(r'<meta\s+name="description"\s+content="([^"]*)"')
    kind = find(r'<article class="(\w+)">').capitalize()
    editions = [
        f'<a href="{address}{quote(file.name)}">{name}</a>'
        for name, suffix in [("PDF", ".pdf"), ("Kindle", ".epub")]
        for file in sorted(page.parent.glob(f"*{suffix}"))
    ]
    signature = find(r"<footer>([^<]*)</footer>\s*</article>").rstrip(".")
    details = " · ".join(filter(None, [kind, *editions, signature]))
    link = f'<a href="{address}">{title}</a>{stop}'
    return f"<li>{link} {description} <small>{details}</small></li>"


def list_links(docs: Path) -> list[str]:
    """What a project's index links to outside docs/, such as its web UIs."""
    index = docs / "index.html"
    html = index.read_text(errors="replace") if index.is_file() else ""
    items: list[str] = re.findall(r"<li>.*?</li>", html, re.DOTALL)
    return [item for item in items if re.match(r'<li>\s*<a href="https?:', item)]


def list_project(name: str, docs: Path, heading: str) -> str:
    """A section of the home page, or nothing if there is nothing to list yet."""
    start = f"/{quote(name)}/"
    items = [
        list_page(page, f"{start}{quote(str(page.parent.relative_to(docs)))}/")
        for page in find_pages(docs)
    ]
    items += list_links(docs)
    if not items:
        return ""
    title = f'<h2><a href="{start}">{escape(heading)}</a></h2>'
    return "\n".join(["<section>", title, "<ul>", *items, "</ul>", "</section>"])


def build_home(projects: dict[str, Path]) -> str:
    """The home page: the project that changed last comes first, the examples last."""

    def last_change(name: str) -> float:
        return max((p.stat().st_mtime for p in find_pages(projects[name])), default=0)

    names = sorted(projects, key=last_change, reverse=True)
    sections = [list_project(name, projects[name], name) for name in names]
    sections.append(
        list_project("examples", SKILL / "examples", "Writeup skill examples")
    )
    machine = escape(socket.gethostname())
    return HOME.format(machine=machine, sections="\n".join(filter(None, sections)))


class Handler(SimpleHTTPRequestHandler):
    """The first part of an address names a folder, and the rest is a path inside it."""

    root: Path

    def send_head(self) -> BinaryIO | None:
        projects = find_projects(self.root)
        name = unquote(urlsplit(self.path).path.lstrip("/").partition("/")[0])
        if not name:
            return self.send_home(build_home(projects).encode())
        folders = {
            **projects,
            "assets": SKILL / "assets",
            "examples": SKILL / "examples",
        }
        if name not in folders:
            self.send_error(HTTPStatus.NOT_FOUND)
            return None
        self.directory = str(folders[name])
        return super().send_head()

    def send_home(self, page: bytes) -> io.BytesIO:
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        return io.BytesIO(page)

    def translate_path(self, path: str) -> str:
        return super().translate_path("/" + path.lstrip("/").partition("/")[2])

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")  # so a refresh shows any edit
        super().end_headers()


def tailscale_address() -> str:
    """This machine's address on Tailscale. Stops the program if there is none yet."""
    command = ["tailscale", "ip", "-4"]
    answer = subprocess.run(command, stdout=subprocess.PIPE, text=True)
    if answer.returncode:
        sys.exit("Tailscale isn't up")
    return answer.stdout.strip()


def main() -> None:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    parser.add_argument("projects", type=Path, help="the folder with your projects")
    parser.add_argument("--port", type=int, default=8001)
    parser.add_argument("--bind", help="address to listen on (default: Tailscale's)")
    args = parser.parse_args()

    Handler.root = args.projects.resolve(strict=True)
    address = args.bind or tailscale_address()
    with ThreadingHTTPServer((address, args.port), Handler) as server:
        print(f"Serving http://{address}:{args.port}/", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
