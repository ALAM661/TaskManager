"""Generate original transparent message stickers and animated WebP assets."""

from __future__ import annotations

import html
import math
import os
import shutil
import subprocess
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "resources/js/Pages/Messages/stickers/library"
CELL = 160
PNG_SIZE = 128
EDGE = os.environ.get(
    "EDGE_PATH",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
)
FFMPEG = shutil.which("ffmpeg") or r"C:\ffmpeg\bin\ffmpeg.exe"

ANIMALS = [
    {"key": "cat", "name": "Chat", "body": "#f2a66f", "light": "#fff0d9", "dark": "#6e4937", "accent": "#ec6b89", "ears": "point"},
    {"key": "dog", "name": "Chien", "body": "#ca8754", "light": "#ffe2bd", "dark": "#62412e", "accent": "#54b7cf", "ears": "floppy"},
    {"key": "fox", "name": "Renard", "body": "#f07938", "light": "#fff0dc", "dark": "#763a28", "accent": "#9b69cf", "ears": "point"},
    {"key": "bear", "name": "Ours", "body": "#a87550", "light": "#f4dbc3", "dark": "#533a32", "accent": "#49a89c", "ears": "round"},
    {"key": "rabbit", "name": "Lapin", "body": "#f0cad0", "light": "#fff2ef", "dark": "#674754", "accent": "#f18bb0", "ears": "long"},
    {"key": "panda", "name": "Panda", "body": "#f7f5f0", "light": "#ffffff", "dark": "#292f3b", "accent": "#e96d83", "ears": "round"},
    {"key": "frog", "name": "Grenouille", "body": "#70c875", "light": "#d8f6a0", "dark": "#245846", "accent": "#f2bd47", "ears": "frog"},
    {"key": "penguin", "name": "Pingouin", "body": "#34445c", "light": "#fffaf1", "dark": "#202c40", "accent": "#f0a94d", "ears": "tuft"},
    {"key": "raccoon", "name": "Raton laveur", "body": "#8794a2", "light": "#f6f1e7", "dark": "#354154", "accent": "#70b5d8", "ears": "round"},
    {"key": "tiger", "name": "Tigre", "body": "#f09a38", "light": "#fff0d2", "dark": "#56332d", "accent": "#5b87d6", "ears": "round"},
]

ACTIONS = [
    {"key": "run", "name": "court", "family": "Activités", "terms": "course courir vite énergie"},
    {"key": "dance", "name": "danse", "family": "Activités", "terms": "danser musique fête"},
    {"key": "laugh", "name": "rit", "family": "Expressions", "terms": "rire drôle amusant"},
    {"key": "cry", "name": "pleure", "family": "Expressions", "terms": "pleurer tristesse larmes"},
    {"key": "clap", "name": "applaudit", "family": "Expressions", "terms": "applaudir bravo félicitations"},
    {"key": "sleep", "name": "dort", "family": "Humeurs", "terms": "dormir sommeil fatigué"},
]

ANIMATED_ANIMALS = {
    "run": "dog",
    "dance": "fox",
    "laugh": "cat",
    "cry": "rabbit",
    "clap": "panda",
    "sleep": "bear",
}


def path(d: str, fill: str = "none", stroke: str | None = None, width: int = 0, extra: str = "") -> str:
    stroke_attributes = f' stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"' if stroke else ""
    return f'<path d="{d}" fill="{fill}"{stroke_attributes} {extra}/>'


def animal_svg(animal: dict[str, str], action: str, frame: int = 2) -> str:
    body, light, dark, accent = animal["body"], animal["light"], animal["dark"], animal["accent"]
    phase = math.sin(frame * math.pi / 4)
    bounce = -round(abs(phase) * 4) if action in {"run", "dance", "laugh", "clap"} else round(abs(phase) * (5 if action in {"cry", "sleep"} else 2))

    ear_shapes = {
        "point": f'<path d="M78 64 67 22q25 7 34 31m28 11 12-42q-25 8-34 31" fill="{body}" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><path d="m78 52-4-16q10 6 14 15m30 1 5-16q-10 6-14 15" fill="{accent}"/>',
        "floppy": f'<path d="M83 56Q48 7 50 61q8 20 29 12m48-17q35-49 33 5-8 20-29 12" fill="{body}" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><path d="M61 49q6 13 15 18m88-18q-6 13-15 18" fill="none" stroke="{accent}" stroke-width="7"/>',
        "round": f'<circle cx="78" cy="47" r="20" fill="{body}" stroke="#fff" stroke-width="9"/><circle cx="162" cy="47" r="20" fill="{body}" stroke="#fff" stroke-width="9"/><circle cx="78" cy="47" r="9" fill="{accent}"/><circle cx="162" cy="47" r="9" fill="{accent}"/>',
        "long": f'<path d="M87 58Q53 3 65 3q29 1 35 48m35 7q34-55 22-55-29 1-35 48" fill="{body}" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><path d="M82 42Q70 15 70 13m61 29q12-27 12-29" fill="none" stroke="{accent}" stroke-width="8" stroke-linecap="round"/>',
        "frog": f'<circle cx="81" cy="51" r="22" fill="{body}" stroke="#fff" stroke-width="9"/><circle cx="159" cy="51" r="22" fill="{body}" stroke="#fff" stroke-width="9"/><circle cx="81" cy="49" r="8" fill="#fff"/><circle cx="159" cy="49" r="8" fill="#fff"/>',
        "tuft": f'<path d="M98 44q-17-34 6-22 8-28 18 2 22-20 12 14" fill="{accent}" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>',
    }

    tails = {
        "cat": f'<path d="M151 159q49 1 31-37-8-16-18-8" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round"/><path d="M151 159q49 1 31-37-8-16-18-8" fill="none" stroke="{body}" stroke-width="15" stroke-linecap="round"/>',
        "dog": f'<path d="M151 153q28-30 30-7-2 17-17 20" fill="none" stroke="#fff" stroke-width="23" stroke-linecap="round"/><path d="M151 153q28-30 30-7-2 17-17 20" fill="none" stroke="{body}" stroke-width="14" stroke-linecap="round"/>',
        "fox": f'<path d="M151 155q47-40 28-5-8 18-27 22" fill="none" stroke="#fff" stroke-width="27" stroke-linecap="round"/><path d="M151 155q47-40 28-5-8 18-27 22" fill="none" stroke="{body}" stroke-width="17" stroke-linecap="round"/><path d="M177 144l10 7-14 7" fill="{light}"/>',
        "raccoon": f'<path d="M151 155q42-31 31-2-9 20-27 19" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"/><path d="M151 155q42-31 31-2-9 20-27 19" fill="none" stroke="{body}" stroke-width="16" stroke-linecap="round" stroke-dasharray="8 9"/>',
        "tiger": f'<path d="M151 155q39 4 27-21-9-13-16-5" fill="none" stroke="#fff" stroke-width="23" stroke-linecap="round"/><path d="M151 155q39 4 27-21-9-13-16-5" fill="none" stroke="{body}" stroke-width="14" stroke-linecap="round"/>',
    }
    tail = tails.get(animal["key"], "")

    if action == "run":
        left_arm = (52, 94 + round(7 * phase))
        right_arm = (188, 104 - round(7 * phase))
        left_leg = (68 + round(9 * phase), 218)
        right_leg = (172 - round(9 * phase), 215)
    elif action == "dance":
        left_arm, right_arm = (49, 50 + round(7 * phase)), (191, 55 - round(7 * phase))
        left_leg, right_leg = (68, 218), (174, 211)
    elif action == "laugh":
        left_arm, right_arm = (81, 103), (159, 103)
        left_leg, right_leg = (91, 220), (148, 220)
    elif action == "cry":
        left_arm, right_arm = (75, 96), (165, 96)
        left_leg, right_leg = (89, 220), (151, 220)
    elif action == "clap":
        spread = 12 + round(7 * phase)
        left_arm, right_arm = (120 - spread, 92), (120 + spread, 92)
        left_leg, right_leg = (83, 220), (157, 220)
    else:
        left_arm, right_arm = (68, 144), (172, 144)
        left_leg, right_leg = (91, 220), (149, 220)

    def limb(start_x: int, start_y: int, end_x: int, end_y: int, color: str = body) -> str:
        elbow_x = round((start_x + end_x) / 2 + (10 if end_x > start_x else -10))
        elbow_y = round((start_y + end_y) / 2 - 12)
        d = f"M{start_x} {start_y} Q{elbow_x} {elbow_y} {end_x} {end_y}"
        return path(d, stroke="#fff", width=27) + path(d, stroke=color, width=17) + f'<circle cx="{end_x}" cy="{end_y}" r="10" fill="{color}" stroke="#fff" stroke-width="5"/>'

    arms = limb(84, 125, *left_arm) + limb(156, 125, *right_arm)
    legs = limb(101, 175, *left_leg, color=dark) + limb(139, 175, *right_leg, color=dark)
    feet = f'<ellipse cx="{left_leg[0]-5}" cy="{left_leg[1]}" rx="17" ry="8" fill="{accent}" stroke="#fff" stroke-width="5"/><ellipse cx="{right_leg[0]+5}" cy="{right_leg[1]}" rx="17" ry="8" fill="{accent}" stroke="#fff" stroke-width="5"/>'
    body_shape = f'<ellipse cx="120" cy="149" rx="43" ry="48" fill="{body}" stroke="#fff" stroke-width="11"/><ellipse cx="120" cy="154" rx="25" ry="33" fill="{light}" opacity=".92"/>'
    head = f'<circle cx="120" cy="79" r="48" fill="{body}" stroke="#fff" stroke-width="11"/>'

    face_details = ""
    if animal["key"] == "panda":
        face_details += '<ellipse cx="101" cy="77" rx="12" ry="16" fill="#263344" transform="rotate(25 101 77)"/><ellipse cx="139" cy="77" rx="12" ry="16" fill="#263344" transform="rotate(-25 139 77)"/>'
    elif animal["key"] == "raccoon":
        face_details += '<path d="M78 72q18-20 39 1l-9 18-16-7-17 8-9-13zm42 1q20-20 40 1l-9 17-16-7-15 8-4-14z" fill="#455267"/>'
    elif animal["key"] == "tiger":
        face_details += f'<path d="M95 38l9 15m38-15-9 15m-47 34 14 2m39-2-14 2" stroke="{dark}" stroke-width="6" stroke-linecap="round"/>'
    elif animal["key"] == "penguin":
        face_details += '<ellipse cx="120" cy="105" rx="27" ry="31" fill="#fffaf1"/><path d="M109 91l11 9 11-9-11 20z" fill="#f2a84b" stroke="#fff" stroke-width="3"/>'
    elif animal["key"] in {"dog", "bear", "fox", "cat", "rabbit"}:
        muzzle = "<ellipse cx='120' cy='96' rx='22' ry='14' fill='%s'/>" % light
        face_details += muzzle
        if animal["key"] == "cat":
            face_details += f'<path d="M103 96l-27-7m28 14-29 2m53-9 27-7m-27 14 29 2" stroke="{dark}" stroke-width="3" stroke-linecap="round"/>'
        if animal["key"] == "fox":
            face_details += '<path d="M75 90q14-16 29-8m32 0q15-8 29 8" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'

    if action == "sleep":
        eyes = '<path d="M99 77q8 8 16 0m10 0q8 8 16 0" fill="none" stroke="#283448" stroke-width="5" stroke-linecap="round"/>'
        mouth = '<path d="M114 99q7 5 14 0" fill="none" stroke="#8f4555" stroke-width="4" stroke-linecap="round"/>'
    elif action == "laugh":
        eyes = '<path d="M98 74q8-10 16 0m12 0q8-10 16 0" fill="none" stroke="#283448" stroke-width="5" stroke-linecap="round"/>'
        mouth = '<ellipse cx="120" cy="99" rx="13" ry="15" fill="#8f3047" stroke="#fff" stroke-width="4"/><path d="M110 101q10 5 20 0" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
    elif action == "cry":
        eyes = '<path d="M99 76l8-5 8 5m10 0 8-5 8 5" fill="none" stroke="#283448" stroke-width="4" stroke-linecap="round"/>'
        mouth = '<path d="M111 104q9-10 18 0" fill="none" stroke="#8f4555" stroke-width="4" stroke-linecap="round"/>'
    else:
        eyes = '<ellipse cx="107" cy="76" rx="4.5" ry="6" fill="#263344"/><ellipse cx="133" cy="76" rx="4.5" ry="6" fill="#263344"/>'
        mouth = '<path d="M108 96q12 13 24 0" fill="none" stroke="#8f4555" stroke-width="4" stroke-linecap="round"/>'

    if animal["key"] == "frog":
        eyes = '<circle cx="88" cy="58" r="11" fill="#fff" stroke="#fff" stroke-width="3"/><circle cx="152" cy="58" r="11" fill="#fff" stroke="#fff" stroke-width="3"/><circle cx="90" cy="59" r="4" fill="#263344"/><circle cx="150" cy="59" r="4" fill="#263344"/>'
        face_details = '<path d="M103 93q17 7 34 0" fill="none" stroke="#245846" stroke-width="4" stroke-linecap="round"/>'
        mouth = ""

    cheeks = f'<circle cx="91" cy="91" r="7" fill="{accent}" opacity=".62"/><circle cx="149" cy="91" r="7" fill="{accent}" opacity=".62"/>'
    sleep_details = '<path d="M164 39h18l-16 16h18" fill="none" stroke="#6794d2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M178 72h13l-12 12h13" fill="none" stroke="#6794d2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' if action == "sleep" else ""
    tear_motion = round((phase + 1) * 4)
    tears = f'<g transform="translate(0 {tear_motion})"><path d="M95 91q-12 15 0 21 12-6 0-21m50 0q-12 15 0 21 12-6 0-21" fill="#55bde9" stroke="#fff" stroke-width="3"/></g>' if action == "cry" else ""
    if action == "laugh":
        tears = f'<g transform="translate(0 {tear_motion})"><path d="M88 84q-9 16 0 19 9-4 0-19m64 0q-9 16 0 19 9-4 0-19" fill="#55bde9" stroke="#fff" stroke-width="3"/></g>'

    if action == "sleep":
        blanket = f'<path d="M73 151q47-20 94 0l-3 44q-44 15-88 0z" fill="{accent}" stroke="#fff" stroke-width="9"/><path d="M80 164q40-13 77 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'
        body_shape = body_shape + blanket

    if action == "run":
        decor = '<path d="M22 98h29m-36 17h21m137-40h20m-16 15h13" stroke="#84c7ec" stroke-width="6" stroke-linecap="round"/><path d="M49 41l5-11 5 11 11 5-11 5-5 11-5-11-11-5z" fill="#f8d264" stroke="#fff" stroke-width="3"/>'
    elif action == "dance":
        decor = '<path d="M42 35l4-9 4 9 9 4-9 4-4 9-4-9-9-4zm123 57 3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#f5cb4d" stroke="#fff" stroke-width="3"/><path d="M62 50q8-11 16 0m76-10 8 10" fill="none" stroke="#b075cf" stroke-width="4" stroke-linecap="round"/>'
    elif action == "clap":
        decor = '<path d="M120 45l5-12 5 12 12 5-12 5-5 12-5-12-12-5z" fill="#f5cb4d" stroke="#fff" stroke-width="3"/><path d="M61 88l-9-7m105 8 9-7m-94 45-9 4m93-4 9 4" stroke="#8bcf9e" stroke-width="5" stroke-linecap="round"/>'
    elif action == "sleep":
        decor = ""
    elif action == "cry":
        decor = '<path d="M55 48q8 9 0 18m126 2q-8 9 0 18" fill="none" stroke="#71b8e4" stroke-width="5" stroke-linecap="round"/>'
    else:
        decor = '<path d="M46 47l5-10 5 10 10 4-10 4-5 10-5-10-10-4zm125 77 4-8 4 8 8 4-8 4-4 8-4-8-8-4z" fill="#f5cb4d" stroke="#fff" stroke-width="3"/>'

    left_hand = ""
    right_hand = ""
    if action == "clap":
        left_hand = f'<path d="M{left_arm[0]} {left_arm[1]-3}l8-12m-5 13 13-11m-7 14 14-9" stroke="{light}" stroke-width="4" stroke-linecap="round"/>'
        right_hand = f'<path d="M{right_arm[0]} {right_arm[1]-3}l-8-12m5 13-13-11m7 14-14-9" stroke="{light}" stroke-width="4" stroke-linecap="round"/>'

    inner_ears = ear_shapes[animal["ears"]]
    if animal["key"] == "penguin":
        face_details += '<ellipse cx="120" cy="99" rx="22" ry="14" fill="#fffaf1"/>'
        mouth = '<path d="M110 91l10 10 10-10-10 17z" fill="#f2a84b" stroke="#fff" stroke-width="3"/>'

    content = f'''<g transform="translate(0 {bounce})">
      {decor}
      {tail}
      {legs}{feet}
      {arms}{left_hand}{right_hand}
      {body_shape}
      {inner_ears}{head}{face_details}{eyes}{mouth}{cheeks}{tears}
      {sleep_details}
      {f'<path d="M98 34q22-20 44 0l-4 14q-18-9-36 0z" fill="{accent}" stroke="#fff" stroke-width="6"/>' if action == 'sleep' else ''}
    </g>'''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">{content}</svg>'


def make_html(items: list[tuple[Path, str]], columns: int, destination: Path) -> tuple[int, int]:
    rows = math.ceil(len(items) / columns)
    width, height = columns * CELL, rows * CELL
    cells = []
    for source, label in items:
        cells.append(f'<div class="cell"><img alt="{html.escape(label)}" src="{source.as_uri()}"></div>')
    destination.write_text(
        '<!doctype html><html><head><meta charset="utf-8"><style>'
        f'html,body{{margin:0;width:{width}px;height:{height}px;overflow:hidden;background:transparent}}'
        f'.sheet{{display:grid;width:{width}px;height:{height}px;grid-template-columns:repeat({columns},{CELL}px);grid-auto-rows:{CELL}px}}'
        f'.cell{{width:{CELL}px;height:{CELL}px;display:grid;place-items:center;background:transparent}}'
        '.cell img{width:146px;height:146px;object-fit:contain}'
        '</style></head><body><main class="sheet">'
        + ''.join(cells)
        + '</main></body></html>',
        encoding='utf-8',
    )
    return width, height


def screenshot(edge: Path, page: Path, output: Path, width: int, height: int, profile: Path) -> None:
    profile.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        str(edge), '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
        '--allow-file-access-from-files', '--hide-scrollbars', '--force-device-scale-factor=1',
        '--default-background-color=00000000', f'--window-size={width},{height}',
        '--virtual-time-budget=3000', f'--user-data-dir={profile}', f'--screenshot={output}', page.as_uri(),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def crop_tiles(ffmpeg: Path, sheet: Path, rows: list[tuple[int, int, Path]]) -> None:
    for x, y, destination in rows:
        destination.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([
            str(ffmpeg), '-y', '-v', 'error', '-i', str(sheet),
            '-vf', f'crop={CELL}:{CELL}:{x}:{y},scale={PNG_SIZE}:{PNG_SIZE}:flags=lanczos,format=rgba',
            '-frames:v', '1', str(destination),
        ], check=True)


def main() -> None:
    edge = Path(EDGE)
    ffmpeg = Path(FFMPEG)
    if not edge.exists():
        raise SystemExit(f'Edge not found at {edge}; set EDGE_PATH to the local browser executable.')
    if not ffmpeg.exists():
        raise SystemExit(f'ffmpeg not found at {ffmpeg}; set FFMPEG to its local executable.')

    OUTPUT.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='carrez-stickers-'))
    svg_dir = work / 'svg'
    svg_dir.mkdir()

    static_items: list[tuple[Path, str]] = []
    for animal in ANIMALS:
        for action in ACTIONS:
            key = f"{animal['key']}-{action['key']}"
            source = svg_dir / f'{key}.svg'
            source.write_text(animal_svg(animal, action['key']), encoding='utf-8')
            static_items.append((source, f"{animal['name']} {action['name']}"))

    static_html = work / 'static.html'
    static_width, static_height = make_html(static_items, 10, static_html)
    static_sheet = work / 'static-sheet.png'
    screenshot(edge, static_html, static_sheet, static_width, static_height, work / 'edge-static-profile')
    crop_tiles(ffmpeg, static_sheet, [
        (column * CELL, row * CELL, OUTPUT / f"{animal['key']}-{action['key']}.png")
        for index, (animal, action) in enumerate((animal, action) for animal in ANIMALS for action in ACTIONS)
        for row, column in [(index // 10, index % 10)]
    ])

    animation_items: list[tuple[Path, str, str, int]] = []
    animal_lookup = {animal['key']: animal for animal in ANIMALS}
    for action_index, action in enumerate(ACTIONS):
        animal = animal_lookup[ANIMATED_ANIMALS[action['key']]]
        for frame in range(8):
            source = svg_dir / f"anim-{action['key']}-{frame:02d}.svg"
            source.write_text(animal_svg(animal, action['key'], frame), encoding='utf-8')
            animation_items.append((source, f"{animal['name']} {action['name']}", action['key'], frame))

    animation_html = work / 'animated.html'
    animation_width, animation_height = make_html([(item[0], item[1]) for item in animation_items], 8, animation_html)
    animation_sheet = work / 'animated-sheet.png'
    screenshot(edge, animation_html, animation_sheet, animation_width, animation_height, work / 'edge-animated-profile')
    frame_paths: dict[str, list[Path]] = {action['key']: [] for action in ACTIONS}
    crops = []
    for index, (_, _, action_key, frame) in enumerate(animation_items):
        path = work / action_key / f'frame-{frame:02d}.png'
        frame_paths[action_key].append(path)
        row, column = index // 8, index % 8
        crops.append((column * CELL, row * CELL, path))
    crop_tiles(ffmpeg, animation_sheet, crops)

    for action in ACTIONS:
        output = OUTPUT / f"anim-{action['key']}.webp"
        subprocess.run([
            str(ffmpeg), '-y', '-v', 'error', '-framerate', '10', '-i',
            str(work / action['key'] / 'frame-%02d.png'), '-an', '-c:v', 'libwebp_anim',
            '-lossless', '0', '-quality', '78', '-compression_level', '6', '-loop', '0', str(output),
        ], check=True)

    print(f'Generated {len(static_items)} transparent PNG stickers and {len(ACTIONS)} animated WebP stickers in {OUTPUT}')


if __name__ == '__main__':
    main()
