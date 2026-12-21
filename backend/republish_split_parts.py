"""Rewrite the local library parts as single practice lines."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from backend.satb_splitter import extract_practice_parts

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = ROOT / "data" / "local" / "files" / "library"
DB_PATH = ROOT / "data" / "local" / "db.json"
SONGS = [
    "a-rumor-in-st-petersburg",
    "be-our-guest",
    "from-now-on",
    "one-day-more",
    "you-will-be-found",
]


def main() -> None:
    db = json.loads(DB_PATH.read_text(encoding="utf-8"))
    new_parts: list[dict] = []

    for song_id in SONGS:
        song_dir = LIBRARY / song_id
        parts_dir = song_dir / "parts"
        staging = song_dir / "parts-staging"
        if staging.exists():
            shutil.rmtree(staging)
        extracted = extract_practice_parts(song_dir / "full.musicxml", staging)
        if parts_dir.exists():
            shutil.rmtree(parts_dir)
        parts_dir.mkdir(parents=True, exist_ok=True)

        for index, part in enumerate(extracted, start=1):
            musicxml_name = f"{index}.musicxml"
            midi_name = f"{index}.mid"
            shutil.copyfile(part["musicxml"], parts_dir / musicxml_name)
            shutil.copyfile(part["midi"], parts_dir / midi_name)
            new_parts.append(
                {
                    "id": part["id"],
                    "songId": song_id,
                    "partName": part["name"],
                    "musicxmlPath": f"library/{song_id}/parts/{musicxml_name}",
                    "midiPath": f"library/{song_id}/parts/{midi_name}",
                    "displayOrder": index,
                }
            )
            print(f"{song_id}: {part['name']}")
        shutil.rmtree(staging)

    db["vocalParts"] = new_parts
    DB_PATH.write_text(json.dumps(db, indent=2) + "\n", encoding="utf-8")
    print("updated", DB_PATH)


if __name__ == "__main__":
    main()
