#!/usr/bin/env python3
"""
Build a game into an upload-ready zip for CrazyGames (or any HTML5 portal).

    python tools/build.py stardust-forge        # one game
    python tools/build.py --all                 # every game

What it does:
  1. Copies games/<game>/ into dist/<game>/ (skipping README.md, marketing/, mixamo/, tools/ and dot-files).
  2. Copies the shared kit files the game uses into dist/<game>/shared/
     (and whatever those files import from shared/)
     and rewrites "../shared/" to "shared/" in .html/.css/.js files.
  3. Checks that every local <script src> and <link href> in index.html exists.
  4. Writes dist/<game>.zip with index.html at the root.
Works on Windows, macOS and Linux (Python 3.8+, no extra packages).
"""
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # .../games
SHARED = os.path.join(ROOT, 'shared')
DIST = os.path.join(ROOT, 'dist')
SKIP_DIRS = {'shared', 'tools', 'dist', '_template'}
GAME_SKIP_DIRS = {'marketing', 'mixamo', 'tools'}  # store art, source downloads, converters
SKIP_FILES = {'README.md', '.DS_Store', 'Thumbs.db'}
TEXT_EXT = {'.html', '.css', '.js', '.json'}


def list_games():
    return sorted(d for d in os.listdir(ROOT)
                  if os.path.isdir(os.path.join(ROOT, d)) and d not in SKIP_DIRS and not d.startswith('.')
                  and os.path.exists(os.path.join(ROOT, d, 'index.html')))


def build(game):
    src = os.path.join(ROOT, game)
    if not os.path.exists(os.path.join(src, 'index.html')):
        sys.exit(f'No index.html in {src}')
    out = os.path.join(DIST, game)
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)

    used_shared = set()
    for dirpath, dirnames, filenames in os.walk(src):
        # marketing/ holds store covers and videos, mixamo/ the source FBX downloads, tools/ converters:
        # never part of the game build
        dirnames[:] = [d for d in dirnames if not d.startswith('.') and not (dirpath == src and d in GAME_SKIP_DIRS)]
        rel_dir = os.path.relpath(dirpath, src)
        for name in filenames:
            if name in SKIP_FILES or name.startswith('.'):
                continue
            s = os.path.join(dirpath, name)
            d = os.path.normpath(os.path.join(out, rel_dir, name))
            os.makedirs(os.path.dirname(d), exist_ok=True)
            if os.path.splitext(name)[1].lower() in TEXT_EXT:
                with open(s, encoding='utf-8') as f:
                    text = f.read()
                used_shared.update(re.findall(r'\.\./shared/([\w./-]+)', text))
                text = text.replace('../shared/', 'shared/')
                with open(d, 'w', encoding='utf-8', newline='') as f:
                    f.write(text)
            else:
                shutil.copy2(s, d)

    done = set()
    while used_shared - done:
        rel = min(used_shared - done)
        done.add(rel)
        s = os.path.join(SHARED, rel)
        if not os.path.exists(s):
            sys.exit(f'{game}: references missing shared file "{rel}"')
        d = os.path.join(out, 'shared', rel)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copy2(s, d)
        if rel.endswith('.js') and not rel.endswith('.min.js'):  # shared modules may import other shared modules
            with open(s, encoding='utf-8') as f:
                for imp in re.findall(r"^(?:import|export|\}).* from '(\.{1,2}/[\w./-]+)'", f.read(), re.M):
                    used_shared.add(os.path.normpath(os.path.join(os.path.dirname(rel), imp)).replace(os.sep, '/'))
            if rel.startswith('3d/'):
                used_shared.add('3d/vendor/LICENSE-three.txt')
            if rel.endswith('meshopt_decoder.js'):
                used_shared.add('3d/vendor/LICENSE-meshoptimizer.md')

    # check local references in index.html
    with open(os.path.join(out, 'index.html'), encoding='utf-8') as f:
        html = f.read()
    missing = []
    for ref in re.findall(r'(?:src|href)="([^"]+)"', html):
        if re.match(r'^(https?:|data:|#|mailto:)', ref):
            continue
        if not os.path.exists(os.path.join(out, ref.split('?')[0])):
            missing.append(ref)
    if missing:
        sys.exit(f'{game}: index.html references files that do not exist: {missing}')

    zip_path = os.path.join(DIST, f'{game}.zip')
    total, count = 0, 0
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for dirpath, _, filenames in os.walk(out):
            for name in sorted(filenames):
                full = os.path.join(dirpath, name)
                arc = os.path.relpath(full, out).replace(os.sep, '/')
                z.write(full, arc)
                total += os.path.getsize(full)
                count += 1
    print(f'✔ {game}: {count} files, {total / 1024:.0f} KB unpacked, '
          f'{os.path.getsize(zip_path) / 1024:.0f} KB zipped -> {os.path.relpath(zip_path, ROOT)}')


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        print('Games:', ', '.join(list_games()))
        return
    games = list_games() if args == ['--all'] else args
    for g in games:
        build(g)


if __name__ == '__main__':
    main()
