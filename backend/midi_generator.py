"""Write a MIDI file for one extracted vocal part."""

from __future__ import annotations

from pathlib import Path

from music21 import bar, repeat, stream


def write_midi(part_score: stream.Score, destination: Path) -> Path:
    destination.parent.mkdir(parents=True, exist_ok=True)
    try:
        part_score.write("midi", fp=str(destination))
    except Exception:
        # Audiveris often writes incomplete repeat signs. Playback can still
        # work if those marks are removed and the measures are kept in order.
        cleaned = _without_repeat_marks(part_score)
        try:
            cleaned.write("midi", fp=str(destination))
        except Exception:
            cleaned.write("midi", fp=str(destination), makeNotation=False)
    return destination


def _without_repeat_marks(part_score: stream.Score) -> stream.Score:
    cleaned = part_score.coreCopyAsDerivation("withoutRepeats")
    for measure in cleaned.recurse().getElementsByClass(stream.Measure):
        if isinstance(measure.leftBarline, bar.Repeat):
            measure.leftBarline = None
        if isinstance(measure.rightBarline, bar.Repeat):
            measure.rightBarline = None
    for item in list(cleaned.recurse().getElementsByClass(repeat.RepeatExpression)):
        site = item.activeSite
        if site is not None:
            site.remove(item)
    for item in list(cleaned.recurse().getElementsByClass("RepeatBracket")):
        site = item.activeSite
        if site is not None:
            site.remove(item)
    return cleaned
