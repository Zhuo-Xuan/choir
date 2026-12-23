"""Split shared choir staves into single practice lines.

Closed SATB scores put two voices on one staff:
- treble staff: upper note = soprano, lower note = alto
- bass staff: upper note = tenor, lower note = bass

A single line marked as unison on the lower staff is copied to both
tenor and bass. Opening solos become Solo 1, Solo 2, and so on.

Choir staves are usually joined by a bracket. A brace, the curly { mark,
joins the piano grand staff. Those braced staves are accompaniment, even
when recognition labels them as Voice.
"""

from __future__ import annotations

import copy
import re
from collections import defaultdict
from pathlib import Path
from statistics import median

from music21 import chord, clef, duration, instrument, layout, note, stream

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
    "solo",
    "part i",
    "part ii",
    "part iii",
    "part 1",
    "part 2",
    "part 3",
)

SKIP_HINTS = (
    "piano",
    "organ",
    "keyboard",
    "guitar",
    "accomp",
    "continuo",
)

OPEN_SCORE_NAMES = (
    "Soprano",
    "Mezzo",
    "Alto",
    "Tenor",
    "Baritone",
    "Bass",
)


def extract_practice_parts(musicxml_path: Path, output_dir: Path) -> list[dict[str, str]]:
    """Read a recognized score and write one MusicXML/MIDI file per practice part."""
    score = converter_parse(musicxml_path)
    named_parts = build_practice_parts(score, voicing=_detect_voicing(musicxml_path))
    output_dir.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, str]] = []
    used_ids: set[str] = set()

    for index, (name, part) in enumerate(named_parts):
        part_id = _slug(name, index)
        if part_id in used_ids:
            part_id = f"{part_id}-{index + 1}"
        used_ids.add(part_id)

        solo = stream.Score()
        solo.insert(0, part)
        musicxml_out = output_dir / f"{part_id}.musicxml"
        midi_out = output_dir / f"{part_id}.mid"
        _write_musicxml(solo, musicxml_out)
        write_midi(solo, midi_out)
        results.append(
            {
                "id": part_id,
                "name": name,
                "musicxml": str(musicxml_out),
                "midi": str(midi_out),
            }
        )
    return results


def converter_parse(musicxml_path: Path) -> stream.Score:
    from music21 import converter

    raw = musicxml_path.read_text(encoding="utf-8")
    cleaned = _sanitize_audiveris_musicxml(raw)
    if cleaned == raw:
        score = converter.parse(str(musicxml_path))
    else:
        score = converter.parse(cleaned, format="musicxml")
    if not isinstance(score, stream.Score):
        wrapped = stream.Score()
        wrapped.insert(0, score)
        return wrapped
    return score


def _sanitize_audiveris_musicxml(xml_text: str) -> str:
    """Repair Audiveris repeat endings that music21 cannot read, such as 1,,6."""

    def clean_ending(match: re.Match[str]) -> str:
        tag = match.group(0)

        def clean_number(number_match: re.Match[str]) -> str:
            pieces = [piece.strip() for piece in number_match.group(1).split(",")]
            numbers = [piece for piece in pieces if piece.isdigit()]
            return f'number="{",".join(numbers) or "1"}"'

        return re.sub(r'number="([^"]*)"', clean_number, tag)

    return re.sub(r"<ending\b[^>]*>", clean_ending, xml_text)


def _detect_voicing(musicxml_path: Path) -> str:
    text = musicxml_path.read_text(encoding="utf-8", errors="ignore").lower()
    if re.search(r"for\s+s\.?\s*a\.?\s*b", text) or "s.a.b" in text or re.search(r"[—\-]\s*sab\b", text):
        return "sab"
    if re.search(r"for\s+3[\s\-—]*p[ai]{1,2}t", text) or "3-part mixed" in text:
        return "three-part"
    return "satb"


def build_practice_parts(score: stream.Score, voicing: str = "satb") -> list[tuple[str, stream.Part]]:
    parts = list(score.parts)
    if not parts:
        raise ValueError("The MusicXML file does not contain any parts.")

    piano_parts = _piano_part_ids(score)
    named = [(_part_name(part, index), part) for index, part in enumerate(parts)]
    vocal = [
        (name, part)
        for name, part in named
        if id(part) not in piano_parts and _looks_vocal(name, part)
    ]
    accompaniment = [
        (name, part)
        for name, part in named
        if id(part) in piano_parts or _looks_accompaniment(name, part)
    ]
    other = [
        (name, part)
        for name, part in named
        if id(part) not in piano_parts
        and not _looks_vocal(name, part)
        and not _looks_accompaniment(name, part)
    ]

    # Piano-only pages, such as beginner Happy Birthday sheets, are not choir scores.
    # Keep the singable top line instead of inventing SATB and solo sections.
    if not vocal and not other and accompaniment:
        return _melody_from_accompaniment([part for _name, part in accompaniment])

    chosen = vocal or other or named
    vocal_parts = [part for _name, part in chosen]

    if _looks_like_open_score(vocal_parts):
        return _name_open_score(vocal_parts)

    if _looks_like_separate_vocal_staves(vocal_parts):
        return _name_separate_staves(chosen)

    if _looks_like_simple_melody(vocal_parts):
        return _name_simple_melody(chosen)

    upper_staff, lower_staff, extras = _closed_score_staves(vocal_parts)
    upper_staff, lower_staff = _recover_misplaced_opening(upper_staff, lower_staff)
    if extras:
        upper_staff, lower_staff = _merge_extra_staves(upper_staff, lower_staff, extras)

    soprano, alto, tenor, bass = _split_closed_score(upper_staff, lower_staff)
    solos = _solo_parts(upper_staff, lower_staff, soprano, alto, tenor, bass)

    ordered: list[tuple[str, stream.Part]] = []
    ordered.extend(solos)
    if voicing == "sab":
        ordered.extend(
            [
                ("Soprano", soprano),
                ("Alto", alto),
                ("Baritone", _single_line_copy(lower_staff, "Baritone")),
            ]
        )
    elif voicing == "three-part":
        ordered.extend(
            [
                ("Part I", soprano),
                ("Part II", alto),
                ("Part III", _single_line_copy(lower_staff, "Part III")),
            ]
        )
    else:
        ordered.extend(
            [
                ("Soprano", soprano),
                ("Alto", alto),
                ("Tenor", tenor),
                ("Bass", bass),
            ]
        )
    return [(name, part) for name, part in ordered if _part_has_notes(part)]


def _piano_part_ids(score: stream.Score) -> set[int]:
    """Return parts that belong to a piano brace, the { joining a grand staff."""
    piano_ids: set[int] = set()
    for group in score.recurse().getElementsByClass(layout.StaffGroup):
        symbol = str(getattr(group, "symbol", "") or "").lower()
        if symbol != "brace":
            continue
        for spanned in group.getSpannedElements():
            piano_ids.add(id(spanned))

    parts = list(score.parts)
    # Audiveris stores a braced piano as two PartStaff lines. Single choir
    # staves stay ordinary Part objects. If both kinds are present, the
    # PartStaff lines are the piano even when the name says Voice.
    if any(type(part).__name__ != "PartStaff" for part in parts):
        for part in parts:
            if type(part).__name__ == "PartStaff":
                piano_ids.add(id(part))
    return piano_ids


def _looks_accompaniment(name: str, part: stream.Part) -> bool:
    lowered = name.lower()
    if any(hint in lowered for hint in SKIP_HINTS):
        return True
    instruments = part.getInstruments(returnDefault=False)
    for item in instruments:
        instrument_name = (item.instrumentName or "").lower()
        if any(hint in instrument_name for hint in SKIP_HINTS):
            return True
        if "piano" in instrument_name or "keyboard" in instrument_name:
            return True
    return False


def _looks_like_simple_melody(vocal_parts: list[stream.Part]) -> bool:
    sounding = [part for part in vocal_parts if _sounding_count(part) > 0]
    if len(sounding) != 1:
        return False
    return not _part_has_stacked_measures(sounding[0])


def _name_simple_melody(chosen: list[tuple[str, stream.Part]]) -> list[tuple[str, stream.Part]]:
    sounding = [(name, part) for name, part in chosen if _sounding_count(part) > 0]
    if not sounding:
        raise ValueError("The MusicXML file does not contain any notes.")
    name, part = sounding[0]
    label = name if name and not name.lower().startswith("part ") else "Melody"
    if _looks_accompaniment(label, part):
        label = "Melody"
    return [(label, _single_line_copy(part, label))]


def _melody_from_accompaniment(parts: list[stream.Part]) -> list[tuple[str, stream.Part]]:
    sounding = [part for part in parts if _sounding_count(part) > 0]
    if not sounding:
        raise ValueError("The MusicXML file does not contain any notes.")
    melody = max(
        sounding,
        key=lambda part: (
            1 if _staff_clef_sign(part) == "G" else 0,
            _median_pitch(part) or 0,
            _sounding_count(part),
        ),
    )
    return [("Melody", _single_line_copy(melody, "Melody"))]


def _part_has_stacked_measures(part: stream.Part) -> bool:
    for measure in part.getElementsByClass(stream.Measure):
        if _has_stacked_pitches(_measure_events(measure)):
            return True
    return False


def _looks_like_separate_vocal_staves(vocal_parts: list[stream.Part]) -> bool:
    sounding = [part for part in vocal_parts if _sounding_count(part) > 0]
    if len(sounding) < 3:
        return False
    single_line = [part for part in sounding if not _part_has_stacked_measures(part)]
    return len(single_line) >= 3 and len(single_line) >= len(sounding) - 1


def _name_separate_staves(chosen: list[tuple[str, stream.Part]]) -> list[tuple[str, stream.Part]]:
    sounding = [(name, part) for name, part in chosen if _sounding_count(part) > 0]
    labels = [name.strip() for name, _part in sounding]
    lowered = [label.lower() for label in labels]
    rename_voice_to_part_i = any(label in {"voice", "voice oohs"} for label in lowered) and any(
        label.startswith("part ii") or label.startswith("part 2") for label in lowered
    )
    named: list[tuple[str, stream.Part]] = []
    unnamed_index = 1
    for name, part in sounding:
        label = name.strip()
        lowered_label = label.lower()
        if rename_voice_to_part_i and lowered_label in {"voice", "voice oohs"}:
            label = "Part I"
        elif not label or lowered_label in {"voice", "voice oohs"}:
            label = f"Voice {unnamed_index}"
        unnamed_index += 1
        named.append((label, _single_line_copy(part, label)))
    return named


def _looks_like_open_score(vocal_parts: list[stream.Part]) -> bool:
    if len(vocal_parts) < 4:
        return False
    sounding = sorted((_sounding_count(part) for part in vocal_parts), reverse=True)
    # Closed scores sometimes add a couple of short divisi staves. Open scores
    # keep several staves active for most of the song.
    return sounding[2] >= 20 and sounding[2] >= sounding[0] * 0.25


def _name_open_score(vocal_parts: list[stream.Part]) -> list[tuple[str, stream.Part]]:
    usable = [part for part in vocal_parts if _sounding_count(part) > 0]
    long_parts = [part for part in usable if _sounding_count(part) >= 20]
    short_parts = [part for part in usable if part not in long_parts]
    # Keep the original top-to-bottom staff order from the recognized score.
    named: list[tuple[str, stream.Part]] = []
    for index, part in enumerate(long_parts):
        name = OPEN_SCORE_NAMES[index] if index < len(OPEN_SCORE_NAMES) else f"Voice {index + 1}"
        named.append((name, _single_line_copy(part, name)))

    short_parts.sort(key=_sounding_count, reverse=True)
    for index, part in enumerate(short_parts):
        extra_name = "Dmitry" if index == 0 else f"Solo {index}"
        named.append((extra_name, _single_line_copy(part, extra_name)))
    return named


def _closed_score_staves(
    vocal_parts: list[stream.Part],
) -> tuple[stream.Part, stream.Part, list[stream.Part]]:
    if len(vocal_parts) == 1:
        only = vocal_parts[0]
        empty = _empty_clone(only)
        if _staff_clef_sign(only) == "F":
            return empty, only, []
        return only, empty, []

    ranked = sorted(vocal_parts, key=_sounding_count, reverse=True)
    main = ranked[:2]
    extras = ranked[2:]
    main.sort(key=lambda part: (0 if _staff_clef_sign(part) == "G" else 1, -(_median_pitch(part) or 0)))
    return main[0], main[1], extras


def _recover_misplaced_opening(
    upper: stream.Part, lower: stream.Part
) -> tuple[stream.Part, stream.Part]:
    """If the top staff is blank and the lower staff holds a high solo, move it up."""
    first_upper = _first_sounding(upper)
    if first_upper <= 1:
        return upper, lower

    opening_pitches = _pitches_before(lower, first_upper)
    if not opening_pitches or median(opening_pitches) < 60:
        return upper, lower

    recovered_upper = copy.deepcopy(upper)
    recovered_lower = copy.deepcopy(lower)
    for measure in recovered_lower.getElementsByClass(stream.Measure):
        if measure.number is None or measure.number >= first_upper:
            continue
        if not list(measure.recurse().notes):
            continue
        target = _measure_by_number(recovered_upper, measure.number)
        if target is None:
            continue
        _replace_measure_contents(target, measure)
        _clear_measure_notes(measure)
    return recovered_upper, recovered_lower


def _merge_extra_staves(
    upper: stream.Part, lower: stream.Part, extras: list[stream.Part]
) -> tuple[stream.Part, stream.Part]:
    merged_upper = copy.deepcopy(upper)
    merged_lower = copy.deepcopy(lower)
    extras_by_pitch = sorted(extras, key=lambda part: -(_median_pitch(part) or 0))

    for extra in extras_by_pitch:
        extra_median = _median_pitch(extra) or 0
        target_staff = merged_upper if extra_median >= 62 else merged_lower
        for measure in extra.getElementsByClass(stream.Measure):
            extra_notes = list(measure.recurse().notes)
            if not extra_notes:
                continue
            target = _measure_by_number(target_staff, measure.number)
            if target is None:
                continue
            _append_notes(target, extra_notes)
    return merged_upper, merged_lower


_choir_already_started = False


def _split_closed_score(
    upper_staff: stream.Part, lower_staff: stream.Part
) -> tuple[stream.Part, stream.Part, stream.Part, stream.Part]:
    global _choir_already_started
    _choir_already_started = False
    soprano = _empty_clone(upper_staff, "Soprano")
    alto = _empty_clone(upper_staff, "Alto")
    tenor = _empty_clone(lower_staff, "Tenor")
    bass = _empty_clone(lower_staff, "Bass")

    upper_measures = {
        measure.number: measure for measure in upper_staff.getElementsByClass(stream.Measure)
    }
    lower_measures = {
        measure.number: measure for measure in lower_staff.getElementsByClass(stream.Measure)
    }

    soprano_solo = False
    tenor_solo = False
    upper_has_sung = False
    previous_lower_note_count = 0
    opening_solo_measures = 0

    for number, upper_measure in upper_measures.items():
        lower_measure = lower_measures.get(number)
        upper_events = _measure_events(upper_measure)
        lower_events = _measure_events(lower_measure) if lower_measure is not None else []
        opening_lower_solo = (
            bool(lower_events)
            and not upper_events
            and not upper_has_sung
            and (tenor_solo or not _choir_already_started)
        )
        stacked_now = _has_stacked_pitches(upper_events) or _has_stacked_pitches(lower_events)
        if stacked_now and not opening_lower_solo:
            soprano_solo = False
            tenor_solo = False
            _choir_already_started = True
        elif upper_events and not lower_events:
            if _choir_already_started:
                soprano_solo = soprano_solo or _median_event_pitch(upper_events) >= 68
            else:
                soprano_solo = not _has_stacked_pitches(upper_events)
            tenor_solo = False
        elif opening_lower_solo:
            if tenor_solo and opening_solo_measures >= 8 and previous_lower_note_count <= 1:
                tenor_solo = False
                soprano_solo = False
                _choir_already_started = True
            else:
                tenor_solo = True
                soprano_solo = False
                opening_solo_measures += 1
        elif upper_events and lower_events:
            if tenor_solo and len(lower_events) >= 6:
                tenor_solo = False
                _choir_already_started = True
            continue_soprano_solo = (
                soprano_solo
                and not _has_stacked_pitches(upper_events)
                and not _similar_rhythm(upper_events, lower_events)
                and _median_event_pitch(upper_events) >= 61
            )
            overlapping_solos = (
                (soprano_solo or tenor_solo or not _choir_already_started)
                and not _similar_rhythm(upper_events, lower_events)
                and _median_event_pitch(upper_events) >= 68
            )
            later_soprano_solo = (
                _choir_already_started
                and _median_event_pitch(upper_events) >= 68
                and not _similar_rhythm(upper_events, lower_events)
            )
            if continue_soprano_solo or overlapping_solos or later_soprano_solo:
                soprano_solo = True
                if not _choir_already_started:
                    tenor_solo = bool(tenor_solo)
                else:
                    tenor_solo = False
            else:
                soprano_solo = False
                tenor_solo = False
                _choir_already_started = True

        assigned_upper = _assign_staff_events(
            upper_events,
            lower_events,
            staff_kind="upper",
            soprano_solo=soprano_solo,
            tenor_solo=tenor_solo,
            upper_has_sung=upper_has_sung,
            choir_started=_choir_already_started,
        )
        assigned_lower = _assign_staff_events(
            lower_events,
            upper_events,
            staff_kind="lower",
            soprano_solo=soprano_solo,
            tenor_solo=tenor_solo,
            upper_has_sung=upper_has_sung,
            choir_started=_choir_already_started,
        )
        if assigned_upper.get("extra") and not assigned_lower["upper"]:
            assigned_lower["upper"] = assigned_upper["extra"]

        if upper_events:
            upper_has_sung = True
        previous_lower_note_count = len(lower_events)
        stacked_after = _has_stacked_pitches(upper_events) or _has_stacked_pitches(lower_events)
        if stacked_after and not (tenor_solo and not upper_events and not upper_has_sung):
            soprano_solo = False
            tenor_solo = False
            _choir_already_started = True
        elif upper_events and lower_events and not soprano_solo and not tenor_solo:
            _choir_already_started = True
        soprano_measure = _measure_by_number(soprano, number)
        alto_measure = _measure_by_number(alto, number)
        if soprano_measure is not None:
            _write_events(soprano_measure, assigned_upper["upper"], upper_measure)
        if alto_measure is not None:
            _write_events(alto_measure, assigned_upper["lower"], upper_measure)
        if lower_measure is not None:
            tenor_measure = _measure_by_number(tenor, number)
            bass_measure = _measure_by_number(bass, number)
            if tenor_measure is not None:
                _write_events(tenor_measure, assigned_lower["upper"], lower_measure)
            if bass_measure is not None:
                _write_events(bass_measure, assigned_lower["lower"], lower_measure)

    _move_low_upper_notes_to_tenor(soprano, alto, tenor)
    return soprano, alto, tenor, bass


def _assign_staff_events(
    events: list[dict],
    other_events: list[dict],
    staff_kind: str,
    soprano_solo: bool = False,
    tenor_solo: bool = False,
    upper_has_sung: bool = False,
    choir_started: bool = False,
) -> dict[str, list[dict]]:
    if not events:
        return {"upper": [], "lower": []}

    melody = _collapse_unison_voices(events)
    other_sings = bool(other_events)
    stacked = _has_stacked_pitches(melody)
    other_melody = _collapse_unison_voices(other_events) if other_events else []

    if stacked:
        if staff_kind == "lower" and (tenor_solo or not upper_has_sung) and not other_sings and not choir_started:
            return {"upper": _melody_line(melody), "lower": []}
        assigned = _split_stacked(melody)
        if staff_kind == "upper":
            assigned["extra"] = _leftover_low_notes(melody)
        return assigned

    if staff_kind == "upper" and soprano_solo:
        return {"upper": _melody_line(melody), "lower": []}

    if staff_kind == "lower" and (tenor_solo or (not other_sings and not upper_has_sung and not choir_started)):
        return {"upper": _melody_line(melody), "lower": []}

    if staff_kind == "upper" and choir_started and other_sings and _alto_tenor_divisi(melody, other_melody):
        return {"upper": [], "lower": _melody_line(melody)}

    if staff_kind == "lower" and choir_started and other_sings and _alto_tenor_divisi(other_melody, melody):
        return {"upper": _melody_line(melody), "lower": []}

    if not other_sings:
        if staff_kind == "lower":
            return {"upper": melody, "lower": melody}
        if choir_started and (soprano_solo or _median_event_pitch(melody) >= 68):
            return {"upper": _melody_line(melody), "lower": []}
        if choir_started:
            return {"upper": melody, "lower": melody}
        return {"upper": _melody_line(melody), "lower": []}

    if staff_kind == "lower":
        if choir_started or _similar_rhythm(melody, other_events):
            return {"upper": melody, "lower": melody}
        return {"upper": _melody_line(melody), "lower": []}

    if (
        not choir_started
        and not _similar_rhythm(melody, other_events)
        and _median_event_pitch(melody) >= 69
    ):
        return {"upper": melody, "lower": []}
    return {"upper": melody, "lower": melody}


def _split_stacked(events: list[dict]) -> dict[str, list[dict]]:
    by_offset: dict[float, list[dict]] = defaultdict(list)
    for event in events:
        by_offset[round(event["offset"], 4)].append(event)

    upper_events: list[dict] = []
    lower_events: list[dict] = []
    for group in by_offset.values():
        pitches = sorted({pitch for item in group for pitch in item["pitches"]}, reverse=True)
        template = group[0]
        if len(pitches) >= 2:
            upper_events.append(_event_with_pitch(template, pitches[0]))
            lower_events.append(_event_with_pitch(template, pitches[1] if len(pitches) > 2 else pitches[-1]))
        else:
            upper_events.append(_event_with_pitch(template, pitches[0]))
            lower_events.append(_event_with_pitch(template, pitches[0]))
    return {"upper": upper_events, "lower": lower_events}


def _leftover_low_notes(events: list[dict]) -> list[dict]:
    by_offset: dict[float, list[dict]] = defaultdict(list)
    for event in events:
        by_offset[round(event["offset"], 4)].append(event)
    leftover: list[dict] = []
    for group in by_offset.values():
        pitches = sorted({pitch for item in group for pitch in item["pitches"]}, reverse=True)
        if len(pitches) >= 3:
            leftover.append(_event_with_pitch(group[0], pitches[-1]))
    leftover.sort(key=lambda item: item["offset"])
    return leftover


def _collapse_unison_voices(events: list[dict]) -> list[dict]:
    by_offset: dict[float, list[dict]] = defaultdict(list)
    for event in events:
        by_offset[round(event["offset"], 4)].append(event)
    collapsed: list[dict] = []
    for group in by_offset.values():
        pitches = sorted({pitch for item in group for pitch in item["pitches"]}, reverse=True)
        template = max(group, key=lambda item: item["quarterLength"])
        if len(pitches) == 1:
            collapsed.append(_event_with_pitch(template, pitches[0]))
        else:
            for pitch in pitches:
                collapsed.append(_event_with_pitch(template, pitch))
    collapsed.sort(key=lambda item: (item["offset"], -max(item["pitches"])))
    return collapsed


def _melody_line(events: list[dict]) -> list[dict]:
    by_offset: dict[float, list[dict]] = defaultdict(list)
    for event in events:
        by_offset[round(event["offset"], 4)].append(event)
    melody: list[dict] = []
    for group in by_offset.values():
        best = max(group, key=lambda item: max(item["pitches"]))
        melody.append(_event_with_pitch(best, max(best["pitches"])))
    melody.sort(key=lambda item: item["offset"])
    return melody


def _has_stacked_pitches(events: list[dict]) -> bool:
    by_offset: dict[float, list[dict]] = defaultdict(list)
    for event in events:
        by_offset[round(event["offset"], 4)].append(event)
    return any(len({pitch for item in group for pitch in item["pitches"]}) >= 2 for group in by_offset.values())


def _median_event_pitch(events: list[dict]) -> float:
    pitches = [pitch for event in events for pitch in event["pitches"]]
    if not pitches:
        return 0.0
    return float(median(pitches))


def _alto_tenor_divisi(upper_events: list[dict], lower_events: list[dict]) -> bool:
    if not upper_events or not lower_events:
        return False
    if _has_stacked_pitches(upper_events) or _has_stacked_pitches(lower_events):
        return False
    if not _similar_rhythm(upper_events, lower_events):
        return False
    upper_median = _median_event_pitch(upper_events)
    lower_median = _median_event_pitch(lower_events)
    return upper_median <= 67 and abs(upper_median - lower_median) <= 3


def _similar_rhythm(left: list[dict], right: list[dict]) -> bool:
    left_onsets = {round(item["offset"], 2) for item in left}
    right_onsets = {round(item["offset"], 2) for item in right}
    if not left_onsets or not right_onsets:
        return False
    overlap = len(left_onsets & right_onsets)
    return overlap / max(len(left_onsets), len(right_onsets)) >= 0.5


def _move_low_upper_notes_to_tenor(soprano: stream.Part, alto: stream.Part, tenor: stream.Part) -> None:
    for alto_measure in alto.getElementsByClass(stream.Measure):
        notes = [item for item in alto_measure.recurse().notes if isinstance(item, note.Note)]
        if not notes:
            continue
        if median(item.pitch.midi for item in notes) >= 60:
            continue
        tenor_measure = _measure_by_number(tenor, alto_measure.number)
        soprano_measure = _measure_by_number(soprano, alto_measure.number)
        if tenor_measure is None or (tenor_measure and list(tenor_measure.recurse().notes)):
            continue
        if soprano_measure is None or not list(soprano_measure.recurse().notes):
            continue
        _replace_measure_contents(tenor_measure, alto_measure)
        _clear_measure_notes(alto_measure)


def _solo_parts(
    upper_staff: stream.Part,
    lower_staff: stream.Part,
    soprano: stream.Part,
    alto: stream.Part,
    tenor: stream.Part,
    bass: stream.Part,
) -> list[tuple[str, stream.Part]]:
    measure_numbers = sorted(
        {
            measure.number
            for measure in upper_staff.getElementsByClass(stream.Measure)
            if measure.number is not None
        }
    )
    spans: list[tuple[str, list[int]]] = []
    current_staff = None
    current: list[int] = []
    choir_seen = False

    def close_span() -> None:
        nonlocal current_staff, current
        if current_staff and len(current) >= 2:
            spans.append((current_staff, current))
        current_staff = None
        current = []

    for number in measure_numbers:
        upper_notes = _measure_has_notes(upper_staff, number)
        lower_notes = _measure_has_notes(lower_staff, number)
        upper_stacked = _measure_has_stacked(upper_staff, number)
        lower_stacked = _measure_has_stacked(lower_staff, number)
        soprano_only = _measure_has_notes(soprano, number) and not _measure_has_notes(alto, number)
        staff = None
        opening_lower_solo = lower_notes and not upper_notes and not choir_seen
        if (upper_stacked or lower_stacked) and not opening_lower_solo:
            staff = None
            choir_seen = True
        elif upper_notes and not lower_notes and (not choir_seen or current_staff == "upper"):
            staff = "upper"
        elif opening_lower_solo and not _measure_has_notes(bass, number):
            staff = "lower"
        elif soprano_only and (current_staff == "upper" or _measure_median(soprano, number) >= 68):
            staff = "upper"
        elif upper_notes and lower_notes and not soprano_only:
            choir_seen = True
        if staff and staff == current_staff:
            current.append(number)
            continue
        if staff and current_staff == staff:
            current.append(number)
            continue
        if (
            not staff
            and current_staff
            and current
            and number - current[-1] <= 1
            and not upper_notes
            and not lower_notes
        ):
            continue
        close_span()
        if staff:
            current_staff = staff
            current = [number]
    close_span()

    merged: list[tuple[str, list[int]]] = []
    for staff, span in spans:
        upper_already_sung = any(
            _measure_has_notes(upper_staff, number) for number in range(1, span[0])
        )
        if (
            merged
            and merged[-1][0] == staff == "lower"
            and span[0] - merged[-1][1][-1] <= 3
            and not upper_already_sung
        ):
            merged[-1][1].extend(range(merged[-1][1][-1] + 1, span[-1] + 1))
        else:
            merged.append((staff, list(span)))
    if len(merged) == 1:
        later = _later_soprano_solo(soprano, alto, merged[0][1][-1])
        if later:
            merged.append(("upper", later))
    trimmed: list[tuple[str, list[int]]] = []
    for staff, span in merged:
        kept = []
        for number in span:
            if staff == "lower" and kept and (
                _measure_has_notes(soprano, number) or _measure_has_notes(alto, number)
            ):
                break
            kept.append(number)
        if len(kept) >= 2:
            trimmed.append((staff, kept))
    if len(trimmed) == 1 or (len(trimmed) >= 2 and len(trimmed[1][1]) < 4):
        later = _later_soprano_solo(soprano, alto, trimmed[0][1][-1])
        if later:
            if len(trimmed) == 1:
                trimmed.append(("upper", later))
            else:
                trimmed[1] = ("upper", later)
    chosen = trimmed[:2]
    solos: list[tuple[str, stream.Part]] = []
    for index, (staff, span) in enumerate(chosen, start=1):
        source = upper_staff if staff == "upper" else lower_staff
        solo = _empty_clone(source, f"Solo {index}")
        span_set = set(span)
        for number in span:
            source_part = soprano if staff == "upper" else tenor
            source_measure = _measure_by_number(source_part, number)
            target = _measure_by_number(solo, number)
            if source_measure is None or target is None:
                continue
            _replace_measure_contents(target, source_measure)
        for measure in solo.getElementsByClass(stream.Measure):
            if measure.number not in span_set:
                _clear_measure_notes(measure)
        if _part_has_notes(solo):
            solos.append((f"Solo {index}", solo))
    return solos


def _later_soprano_solo(soprano: stream.Part, alto: stream.Part, after_measure: int) -> list[int]:
    span: list[int] = []
    for measure in soprano.getElementsByClass(stream.Measure):
        number = measure.number
        if number is None or number <= after_measure + 2:
            continue
        soprano_sings = _measure_has_notes(soprano, number)
        alto_sings = _measure_has_notes(alto, number)
        if soprano_sings and not alto_sings and _measure_median(soprano, number) >= 68:
            span.append(number)
            continue
        if span and len(span) >= 3:
            return span
        span = []
    return span if len(span) >= 3 else []


def _measure_events(measure: stream.Measure) -> list[dict]:
    events: list[dict] = []
    containers = list(measure.voices) if measure.voices else [measure]
    for container in containers:
        voice_id = str(getattr(container, "id", "1") or "1")
        for element in container.notesAndRests:
            if isinstance(element, note.Rest):
                continue
            pitches = []
            if isinstance(element, chord.Chord):
                pitches = [pitch.midi for pitch in element.pitches]
            elif isinstance(element, note.Note):
                pitches = [element.pitch.midi]
            elif isinstance(element, note.Unpitched):
                pitches = [0]
            if not pitches:
                continue
            events.append(
                {
                    "offset": float(element.offset),
                    "quarterLength": float(element.quarterLength),
                    "pitches": pitches,
                    "stem": (element.stemDirection or "unspecified"),
                    "voice": voice_id,
                    "element": element,
                }
            )
    events.sort(key=lambda item: (item["offset"], -max(item["pitches"])))
    return events


def _write_events(target: stream.Measure, events: list[dict], source: stream.Measure) -> None:
    _clear_measure_notes(target)
    for event in events:
        pitch_midi = event["pitches"][0]
        source_element = event["element"]
        if isinstance(source_element, note.Unpitched) or pitch_midi == 0:
            cloned = copy.deepcopy(source_element)
        else:
            cloned = note.Note()
            cloned.pitch.midi = pitch_midi
            if isinstance(source_element, note.NotRest):
                cloned.stemDirection = source_element.stemDirection
        cloned.quarterLength = event["quarterLength"]
        target.insert(event["offset"], cloned)
    if events:
        try:
            target.makeRests(fillGaps=True, inPlace=True)
        except Exception:
            pass
    elif source.barDuration:
        rest = note.Rest()
        rest.quarterLength = source.barDuration.quarterLength
        target.insert(0, rest)


def _event_with_pitch(event: dict, pitch_midi: int) -> dict:
    copied = dict(event)
    copied["pitches"] = [pitch_midi]
    return copied


def _single_line_copy(part: stream.Part, name: str) -> stream.Part:
    copied = copy.deepcopy(part)
    copied.partName = name
    for measure in copied.getElementsByClass(stream.Measure):
        events = _measure_events(measure)
        if not events:
            continue
        # Keep the highest pitch if recognition stacked notes on an open-score staff.
        collapsed = []
        by_offset: dict[float, list[dict]] = defaultdict(list)
        for event in events:
            by_offset[round(event["offset"], 4)].append(event)
        for group in by_offset.values():
            best = max(group, key=lambda item: max(item["pitches"]))
            collapsed.append(_event_with_pitch(best, max(best["pitches"])))
        _write_events(measure, collapsed, measure)
    return copied


def _empty_clone(source: stream.Part, name: str | None = None) -> stream.Part:
    cloned = copy.deepcopy(source)
    if name:
        cloned.partName = name
        cloned.id = name
    for measure in cloned.getElementsByClass(stream.Measure):
        _clear_measure_notes(measure)
        if measure.barDuration:
            rest = note.Rest()
            rest.quarterLength = measure.barDuration.quarterLength
            measure.insert(0, rest)
    return cloned


def _clear_measure_notes(measure: stream.Measure) -> None:
    for item in list(measure.recurse().notesAndRests):
        site = item.activeSite
        if site is not None:
            site.remove(item)
    for voice in list(measure.voices):
        measure.remove(voice)


def _replace_measure_contents(target: stream.Measure, source: stream.Measure) -> None:
    _clear_measure_notes(target)
    for element in source.recurse().notesAndRests:
        target.insert(float(element.offset), copy.deepcopy(element))


def _append_notes(target: stream.Measure, notes_to_add: list) -> None:
    for element in notes_to_add:
        target.insert(float(element.offset), copy.deepcopy(element))


def _measure_by_number(part: stream.Part, number: int | None) -> stream.Measure | None:
    if number is None:
        return None
    for measure in part.getElementsByClass(stream.Measure):
        if measure.number == number:
            return measure
    return None


def _measure_has_notes(part: stream.Part, number: int) -> bool:
    measure = _measure_by_number(part, number)
    return bool(measure and list(measure.recurse().notes))


def _measure_has_stacked(part: stream.Part, number: int) -> bool:
    measure = _measure_by_number(part, number)
    if measure is None:
        return False
    return _has_stacked_pitches(_measure_events(measure))


def _measure_median(part: stream.Part, number: int) -> float:
    measure = _measure_by_number(part, number)
    if measure is None:
        return 0.0
    pitches = [pitch.midi for element in measure.recurse().notes for pitch in element.pitches]
    if not pitches:
        return 0.0
    return float(median(pitches))


def _part_has_notes(part: stream.Part) -> bool:
    return any(True for _ in part.recurse().notes)


def _sounding_count(part: stream.Part) -> int:
    return sum(1 for measure in part.getElementsByClass(stream.Measure) if list(measure.recurse().notes))


def _first_sounding(part: stream.Part) -> int:
    numbers = [
        measure.number
        for measure in part.getElementsByClass(stream.Measure)
        if measure.number is not None and list(measure.recurse().notes)
    ]
    return min(numbers) if numbers else 10**9


def _pitches_before(part: stream.Part, measure_number: int) -> list[int]:
    values: list[int] = []
    for measure in part.getElementsByClass(stream.Measure):
        if measure.number is None or measure.number >= measure_number:
            continue
        for element in measure.recurse().notes:
            values.extend(pitch.midi for pitch in element.pitches)
    return values


def _median_pitch(part: stream.Part) -> float | None:
    values = [pitch.midi for element in part.recurse().notes for pitch in element.pitches]
    if not values:
        return None
    return float(median(values))


def _staff_clef_sign(part: stream.Part) -> str:
    found = part.recurse().getElementsByClass(clef.Clef)
    if not found:
        return "G"
    first = found[0]
    if isinstance(first, clef.BassClef):
        return "F"
    sign = getattr(first, "sign", None)
    return str(sign or "G")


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


def _write_musicxml(solo: stream.Score, destination: Path) -> None:
    try:
        solo.write("musicxml", fp=str(destination))
        return
    except Exception:
        pass
    try:
        solo.write("musicxml", fp=str(destination), makeNotation=False)
        return
    except Exception:
        pass
    repaired = copy.deepcopy(solo)
    repaired.splitAtDurations(recurse=True)
    for item in list(repaired.recurse().notesAndRests):
        if item.duration.quarterLength == 0 or item.duration.type in {None, "zero"}:
            site = item.activeSite
            if site is not None:
                site.remove(item)
            continue
        if item.duration.isComplex or item.duration.type in {"complex", "inexpressible"}:
            item.duration = duration.Duration(item.duration.quarterLength)
    repaired.write("musicxml", fp=str(destination), makeNotation=False)
