"""Find vocal parts in a MusicXML score and write one file set per part."""

from __future__ import annotations

import re
from pathlib import Path

from music21 import converter, instrument, stream

from backend.midi_generator import write_midi

VOCAL_HINTS = (
    "soprano",
    "alto",
    "tenor",
    "bass",
    "baritone",
    "mezzo",
    "voice",
    "vocal",
    "choir",
    "chorus",
    "melody",
    "descant",
    "unison",
    "cantus",
    "singer",
)

SKIP_HINTS = (
    "piano",
    "organ",
    "keyboard",
    "guitar",
    "accomp",
    "continuo",
)


def _part_name(part: stream.Part, index: int) -> str:
    name = (part.partName or "").strip()
    if name:
        return name
    instruments = part.getInstruments(returnDefault=False)
    if instruments:
        instrument_name = (instruments[0].instrumentName or "").strip()
        if instrument_name:
            return instrument_name
    return f"Part {index + 1}"


def _looks_vocal(name: str, part: stream.Part) -> bool:
    lowered = name.lower()
    if any(hint in lowered for hint in SKIP_HINTS):
        return False
    if any(hint in lowered for hint in VOCAL_HINTS):
        return True
    instruments = part.getInstruments(returnDefault=False)
    for item in instruments:
        if isinstance(item, instrument.Vocalist):
            return True
        instrument_name = (item.instrumentName or "").lower()
        if any(hint in instrument_name for hint in VOCAL_HINTS):
            return True
        if any(hint in instrument_name for hint in SKIP_HINTS):
            return False
    return False


def _slug(name: str, index: int) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or f"part-{index + 1}"


def extract_parts(musicxml_path: Path, output_dir: Path) -> list[dict[str, str]]:
    """Return extracted vocal parts. If no part looks vocal, keep every part."""
    from backend.satb_splitter import extract_practice_parts

    return extract_practice_parts(musicxml_path, output_dir)


def _write_musicxml(solo: stream.Score, destination: Path) -> None:
    try:
        solo.write("musicxml", fp=str(destination))
    except Exception:
        # Some Audiveris exports have broken voices or ties. Keep the notes
        # even if music21 cannot rebuild the usual MusicXML notation.
        solo.write("musicxml", fp=str(destination), makeNotation=False)
