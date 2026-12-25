#!/usr/bin/env python3
"""Generate web favicons, Apple touch/PWA icons, and iOS AppIcon from the SSR Shield Crest.

Usage:
    python3 scripts/generate-icons.py
    python3 scripts/generate-icons.py --bg "#0E110E" --padding 0.12
    python3 scripts/generate-icons.py --skip-ios
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError as exc:
    sys.exit(
        f"Error: Pillow (PIL) is required to run this script ({exc}). "
        "Install it with: python3 -m pip install pillow"
    )

REPO_ROOT = Path(__file__).resolve().parent.parent

SHIELD_SVG = """<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="46" fill="#B91C1C" stroke="#C5A059" stroke-width="3" />
  <circle cx="50" cy="50" r="35" fill="#EDE4CE" />
  <circle cx="50" cy="50" r="24" fill="#B91C1C" />
  <circle cx="50" cy="50" r="14" fill="#1E3A5F" />
  <path
    d="M50 38L53.2 46.8H62.5L55 52.3L57.9 61.2L50 55.8L42.1 61.2L45 52.3L37.5 46.8H46.8L50 38Z"
    fill="#EDE4CE"
  />
</svg>
"""

# Exact geometry matching web/src/components/SSRLogo.tsx (viewBox 0 0 100 100)
RINGS = [
    (47.5, "#C5A059"),  # Outer gold stroke (r=46, strokeWidth=3 -> outer 47.5)
    (44.5, "#B91C1C"),  # Outer red ring (inner edge of stroke)
    (35.0, "#EDE4CE"),  # Cream ring
    (24.0, "#B91C1C"),  # Inner red ring
    (14.0, "#1E3A5F"),  # Navy core
]

STAR_POINTS = [
    (50.0, 38.0),
    (53.2, 46.8),
    (62.5, 46.8),
    (55.0, 52.3),
    (57.9, 61.2),
    (50.0, 55.8),
    (42.1, 61.2),
    (45.0, 52.3),
    (37.5, 46.8),
    (46.8, 46.8),
]


def hex_to_rgba(color: str) -> tuple[int, int, int, int]:
    c = color.lstrip("#")
    if len(c) != 6:
        raise ValueError(f"Expected 6-digit hex color, got: {color!r}")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


def render_shield(
    size: int,
    *,
    bg_color: str | None = None,
    padding: float = 0.0,
    supersample: int = 8,
) -> Image.Image:
    """Render the SSR Shield Crest at `size`x`size` with supersampled anti-aliasing."""
    hi = max(size * supersample, 512)
    mode = "RGB" if bg_color else "RGBA"
    bg = hex_to_rgba(bg_color)[:3] if bg_color else (0, 0, 0, 0)

    img = Image.new(mode, (hi, hi), bg)
    draw = ImageDraw.Draw(img)

    usable = hi * (1.0 - 2.0 * padding)
    offset = hi * padding
    scale = usable / 100.0
    cx = offset + 50.0 * scale
    cy = offset + 50.0 * scale

    for radius, color in RINGS:
        r = radius * scale
        fill = hex_to_rgba(color)[:3] if mode == "RGB" else hex_to_rgba(color)
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)

    star_fill = hex_to_rgba("#EDE4CE")[:3] if mode == "RGB" else hex_to_rgba("#EDE4CE")
    star_poly = [(offset + x * scale, offset + y * scale) for x, y in STAR_POINTS]
    draw.polygon(star_poly, fill=star_fill)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def update_ios_appicon_contents(appicon_dir: Path, filename: str) -> None:
    contents_path = appicon_dir / "Contents.json"
    if not contents_path.exists():
        raise FileNotFoundError(f"Missing iOS AppIcon Contents.json at {contents_path}")
    data = json.loads(contents_path.read_text(encoding="utf-8"))
    for entry in data.get("images", []):
        if entry.get("platform") == "ios" and entry.get("size") == "1024x1024":
            entry["filename"] = filename
    contents_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate web favicons, Apple touch icons, and iOS AppIcon from the SSR Shield Crest."
    )
    parser.add_argument(
        "--web-dir",
        type=Path,
        default=REPO_ROOT / "web" / "public",
        help="Output directory for web public icons (default: web/public)",
    )
    parser.add_argument(
        "--ios-dir",
        type=Path,
        default=REPO_ROOT / "ios" / "ProjectRebirth" / "Assets.xcassets" / "AppIcon.appiconset",
        help="Output directory for iOS AppIcon.appiconset",
    )
    parser.add_argument(
        "--bg",
        default="#0E110E",
        help="Opaque background hex color for Apple/iOS icons (default: #0E110E)",
    )
    parser.add_argument(
        "--padding",
        type=float,
        default=0.10,
        help="Inset padding ratio for opaque Apple/iOS icons (default: 0.10)",
    )
    parser.add_argument(
        "--skip-ios",
        action="store_true",
        help="Skip generating the iOS AppIcon.appiconset PNG",
    )
    args = parser.parse_args()

    args.web_dir.mkdir(parents=True, exist_ok=True)

    # 1. Scalable SVG favicon
    svg_path = args.web_dir / "favicon.svg"
    svg_path.write_text(SHIELD_SVG, encoding="utf-8")
    print(f"Wrote {svg_path.relative_to(REPO_ROOT)}")

    # 2. Transparent web PNGs
    for name, size in [
        ("favicon-16x16.png", 16),
        ("favicon-32x32.png", 32),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        out = args.web_dir / name
        render_shield(size).save(out, format="PNG", optimize=True)
        print(f"Wrote {out.relative_to(REPO_ROOT)} ({size}x{size})")

    # 3. Multi-resolution favicon.ico (16, 32, 48)
    ico_path = args.web_dir / "favicon.ico"
    render_shield(256).save(
        ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)]
    )
    print(f"Wrote {ico_path.relative_to(REPO_ROOT)} (16/32/48)")

    # 4. Opaque Apple touch icon (180x180)
    apple_path = args.web_dir / "apple-touch-icon.png"
    render_shield(180, bg_color=args.bg, padding=args.padding).save(
        apple_path, format="PNG", optimize=True
    )
    print(f"Wrote {apple_path.relative_to(REPO_ROOT)} (180x180, bg={args.bg})")

    # 5. iOS AppIcon (1024x1024 opaque)
    if not args.skip_ios and args.ios_dir.exists():
        ios_filename = "AppIcon-1024.png"
        ios_path = args.ios_dir / ios_filename
        render_shield(1024, bg_color=args.bg, padding=args.padding, supersample=4).save(
            ios_path, format="PNG", optimize=True
        )
        update_ios_appicon_contents(args.ios_dir, ios_filename)
        print(f"Wrote {ios_path.relative_to(REPO_ROOT)} (1024x1024, bg={args.bg})")


if __name__ == "__main__":
    main()
