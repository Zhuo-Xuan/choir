"""Create original sample MusicXML and MIDI files for the built-in library.

These pieces are original practice examples. They are not published choir
repertoire. Run this script from D:\\code\\choir after music21 is installed:

    python backend\\generate_sample_scores.py
"""

from __future__ import annotations

from pathlib import Path

from music21 import duration, instrument, key, metadata, meter, note, stream, tempo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "scores"

# Each tuple is (pitch, quarterLength, lyric or None).
PartLine = list[tuple[str, float, str | None]]


def add_line(part: stream.Part, line: PartLine) -> None:
    for pitch_name, quarters, lyric in line:
        if pitch_name == "rest":
            event = note.Rest()
        else:
            event = note.Note(pitch_name)
            if lyric:
                event.lyric = lyric
        event.duration = duration.Duration(quarters)
        part.append(event)


def write_song(
    song_id: str,
    title: str,
    composer: str,
    key_name: str,
    parts: list[tuple[str, str, PartLine]],
) -> None:
    folder = OUT / song_id
    folder.mkdir(parents=True, exist_ok=True)

    score = stream.Score()
    score.insert(0, metadata.Metadata(title=title, composer=composer))
    score.insert(0, tempo.MetronomeMark(number=88))

    extracted: list[tuple[str, stream.Score]] = []

    for part_id, part_name, line in parts:
        part = stream.Part(id=part_id)
        part.partName = part_name
        part.insert(0, instrument.Vocalist())
        part.insert(0, meter.TimeSignature("4/4"))
        part.insert(0, key.Key(key_name))
        add_line(part, line)
        score.insert(0, part)

        solo = stream.Score()
        solo.insert(0, tempo.MetronomeMark(number=88))
        solo_part = stream.Part(id=part_id)
        solo_part.partName = part_name
        solo_part.insert(0, instrument.Vocalist())
        solo_part.insert(0, meter.TimeSignature("4/4"))
        solo_part.insert(0, key.Key(key_name))
        add_line(solo_part, line)
        solo.insert(0, solo_part)
        extracted.append((part_id, solo))

    score.write("musicxml", fp=str(folder / "full.musicxml"))
    for part_id, solo in extracted:
        solo.write("musicxml", fp=str(folder / f"{part_id}.musicxml"))
        solo.write("midi", fp=str(folder / f"{part_id}.mid"))


def bars(*measures: PartLine) -> PartLine:
    line: PartLine = []
    for measure in measures:
        line.extend(measure)
    return line


def q(pitch: str, lyric: str | None = None) -> tuple[str, float, str | None]:
    return (pitch, 1.0, lyric)


def h(pitch: str, lyric: str | None = None) -> tuple[str, float, str | None]:
    return (pitch, 2.0, lyric)


def e(pitch: str, lyric: str | None = None) -> tuple[str, float, str | None]:
    return (pitch, 0.5, lyric)


def main() -> None:
    write_song(
        "evening-prayer",
        "Evening Prayer",
        "Elena Voss",
        "F",
        [
            (
                "soprano",
                "Soprano",
                bars(
                    [q("C5", "Eve"), q("C5", "ning"), q("D5", "light"), q("C5", "falls")],
                    [q("A4", "soft"), q("B-4", "ly"), h("C5", "down")],
                    [q("C5", "Hold"), q("D5", "the"), q("E5", "qui"), q("D5", "et")],
                    [q("C5", "of"), q("B-4", "the"), h("A4", "day")],
                    [q("F4", "Sing"), q("A4", "one"), q("C5", "last"), q("D5", "line")],
                    [q("C5", "then"), q("B-4", "let"), h("A4", "it")],
                    [q("G4", "rest"), q("A4", "in"), q("B-4", "peace"), q("A4", "ful")],
                    [h("G4", "sound"), h("F4", ".")],
                ),
            ),
            (
                "alto",
                "Alto",
                bars(
                    [q("A4", "Eve"), q("A4", "ning"), q("B-4", "light"), q("A4", "falls")],
                    [q("F4", "soft"), q("G4", "ly"), h("A4", "down")],
                    [q("A4", "Hold"), q("B-4", "the"), q("C5", "qui"), q("B-4", "et")],
                    [q("A4", "of"), q("G4", "the"), h("F4", "day")],
                    [q("C4", "Sing"), q("F4", "one"), q("A4", "last"), q("B-4", "line")],
                    [q("A4", "then"), q("G4", "let"), h("F4", "it")],
                    [q("E4", "rest"), q("F4", "in"), q("G4", "peace"), q("F4", "ful")],
                    [h("E4", "sound"), h("F4", ".")],
                ),
            ),
            (
                "tenor",
                "Tenor",
                bars(
                    [q("F4", "Eve"), q("F4", "ning"), q("F4", "light"), q("F4", "falls")],
                    [q("C4", "soft"), q("D4", "ly"), h("C4", "down")],
                    [q("F4", "Hold"), q("F4", "the"), q("G4", "qui"), q("F4", "et")],
                    [q("E4", "of"), q("D4", "the"), h("C4", "day")],
                    [q("A3", "Sing"), q("C4", "one"), q("F4", "last"), q("F4", "line")],
                    [q("E4", "then"), q("D4", "let"), h("C4", "it")],
                    [q("C4", "rest"), q("C4", "in"), q("D4", "peace"), q("C4", "ful")],
                    [h("C4", "sound"), h("C4", ".")],
                ),
            ),
            (
                "bass",
                "Bass",
                bars(
                    [q("F3", "Eve"), q("F3", "ning"), q("B-3", "light"), q("A3", "falls")],
                    [q("F3", "soft"), q("G3", "ly"), h("F3", "down")],
                    [q("F3", "Hold"), q("B-3", "the"), q("C4", "qui"), q("B-3", "et")],
                    [q("A3", "of"), q("G3", "the"), h("F3", "day")],
                    [q("F3", "Sing"), q("F3", "one"), q("A3", "last"), q("B-3", "line")],
                    [q("A3", "then"), q("G3", "let"), h("F3", "it")],
                    [q("C3", "rest"), q("F3", "in"), q("G3", "peace"), q("F3", "ful")],
                    [h("C3", "sound"), h("F3", ".")],
                ),
            ),
        ],
    )

    write_song(
        "open-road",
        "The Open Road",
        "Mara Ellison",
        "G",
        [
            (
                "soprano",
                "Soprano",
                bars(
                    [q("D5", "Take"), q("D5", "the"), q("E5", "o"), q("D5", "pen")],
                    [q("B4", "road"), q("A4", "and"), h("G4", "go")],
                    [q("G4", "Wind"), q("A4", "is"), q("B4", "light"), q("C5", "and")],
                    [q("B4", "fields"), q("A4", "are"), h("G4", "wide")],
                    [q("D5", "Step"), q("E5", "by"), q("D5", "step"), q("B4", "we")],
                    [q("C5", "keep"), q("B4", "the"), h("A4", "time")],
                    [q("G4", "Home"), q("A4", "will"), q("B4", "find"), q("A4", "us")],
                    [h("A4", "af"), h("G4", "ter")],
                ),
            ),
            (
                "alto",
                "Alto",
                bars(
                    [q("B4", "Take"), q("B4", "the"), q("C5", "o"), q("B4", "pen")],
                    [q("G4", "road"), q("F#4", "and"), h("G4", "go")],
                    [q("D4", "Wind"), q("E4", "is"), q("G4", "light"), q("A4", "and")],
                    [q("G4", "fields"), q("F#4", "are"), h("G4", "wide")],
                    [q("B4", "Step"), q("C5", "by"), q("B4", "step"), q("G4", "we")],
                    [q("A4", "keep"), q("G4", "the"), h("F#4", "time")],
                    [q("E4", "Home"), q("F#4", "will"), q("G4", "find"), q("F#4", "us")],
                    [h("F#4", "af"), h("G4", "ter")],
                ),
            ),
            (
                "baritone",
                "Baritone",
                bars(
                    [q("G3", "Take"), q("G3", "the"), q("A3", "o"), q("G3", "pen")],
                    [q("D3", "road"), q("D3", "and"), h("G3", "go")],
                    [q("G3", "Wind"), q("G3", "is"), q("D4", "light"), q("C4", "and")],
                    [q("B3", "fields"), q("A3", "are"), h("G3", "wide")],
                    [q("G3", "Step"), q("A3", "by"), q("B3", "step"), q("G3", "we")],
                    [q("A3", "keep"), q("D3", "the"), h("D3", "time")],
                    [q("C3", "Home"), q("D3", "will"), q("G3", "find"), q("D3", "us")],
                    [h("D3", "af"), h("G3", "ter")],
                ),
            ),
        ],
    )

    write_song(
        "harbor-lights",
        "Harbor Lights",
        "Caleb Nguyen",
        "D",
        [
            (
                "melody",
                "Melody",
                bars(
                    [q("F#4", "Har"), q("A4", "bor"), q("B4", "lights"), q("A4", "are")],
                    [q("F#4", "call"), q("E4", "ing"), h("D4", "home")],
                    [q("D4", "Boats"), q("E4", "rock"), q("F#4", "slow"), q("A4", "ly")],
                    [q("B4", "on"), q("A4", "the"), h("F#4", "tide")],
                    [q("A4", "Keep"), q("B4", "the"), q("A4", "lan"), q("F#4", "tern")],
                    [q("E4", "burn"), q("F#4", "ing"), h("D4", "low")],
                    [q("E4", "Morn"), q("F#4", "ing"), q("A4", "comes"), q("F#4", "a")],
                    [h("E4", "gain"), h("D4", ".")],
                ),
            ),
            (
                "descant",
                "Descant",
                bars(
                    [q("A4", "Har"), q("D5", "bor"), q("D5", "lights"), q("C#5", "are")],
                    [q("B4", "call"), q("A4", "ing"), h("F#4", "home")],
                    [q("F#4", "Boats"), q("A4", "rock"), q("B4", "slow"), q("D5", "ly")],
                    [q("D5", "on"), q("C#5", "the"), h("A4", "tide")],
                    [q("D5", "Keep"), q("D5", "the"), q("C#5", "lan"), q("B4", "tern")],
                    [q("A4", "burn"), q("A4", "ing"), h("F#4", "low")],
                    [q("A4", "Morn"), q("B4", "ing"), q("D5", "comes"), q("A4", "a")],
                    [h("A4", "gain"), h("F#4", ".")],
                ),
            ),
        ],
    )

    write_song(
        "winter-canon",
        "Winter Canon",
        "Iris Chen",
        "C",
        [
            (
                "soprano-1",
                "Soprano 1",
                bars(
                    [q("E5", "Snow"), q("E5", "is"), q("D5", "fall"), q("C5", "ing")],
                    [q("D5", "soft"), q("E5", "ly"), h("G4", "now")],
                    [q("G4", "Hold"), q("A4", "the"), q("B4", "lan"), q("C5", "tern")],
                    [q("D5", "close"), q("C5", "and"), h("B4", "warm")],
                    [q("C5", "Win"), q("D5", "ter"), q("E5", "night"), q("D5", "is")],
                    [q("C5", "long"), q("B4", "but"), h("A4", "kind")],
                    [q("G4", "Stay"), q("A4", "and"), q("B4", "sing"), q("A4", "un")],
                    [h("G4", "til"), h("C5", "dawn")],
                ),
            ),
            (
                "soprano-2",
                "Soprano 2",
                bars(
                    [q("C5", "Snow"), q("C5", "is"), q("B4", "fall"), q("A4", "ing")],
                    [q("B4", "soft"), q("C5", "ly"), h("E4", "now")],
                    [q("E4", "Hold"), q("F4", "the"), q("G4", "lan"), q("A4", "tern")],
                    [q("B4", "close"), q("A4", "and"), h("G4", "warm")],
                    [q("A4", "Win"), q("B4", "ter"), q("C5", "night"), q("B4", "is")],
                    [q("A4", "long"), q("G4", "but"), h("F4", "kind")],
                    [q("E4", "Stay"), q("F4", "and"), q("G4", "sing"), q("F4", "un")],
                    [h("E4", "til"), h("G4", "dawn")],
                ),
            ),
            (
                "alto-1",
                "Alto 1",
                bars(
                    [q("G4", "Snow"), q("G4", "is"), q("G4", "fall"), q("F4", "ing")],
                    [q("F4", "soft"), q("G4", "ly"), h("C4", "now")],
                    [q("C4", "Hold"), q("D4", "the"), q("E4", "lan"), q("F4", "tern")],
                    [q("G4", "close"), q("F4", "and"), h("E4", "warm")],
                    [q("F4", "Win"), q("G4", "ter"), q("G4", "night"), q("G4", "is")],
                    [q("F4", "long"), q("E4", "but"), h("D4", "kind")],
                    [q("C4", "Stay"), q("D4", "and"), q("E4", "sing"), q("D4", "un")],
                    [h("C4", "til"), h("E4", "dawn")],
                ),
            ),
            (
                "alto-2",
                "Alto 2",
                bars(
                    [q("E4", "Snow"), q("E4", "is"), q("D4", "fall"), q("C4", "ing")],
                    [q("D4", "soft"), q("E4", "ly"), h("G3", "now")],
                    [q("G3", "Hold"), q("A3", "the"), q("B3", "lan"), q("C4", "tern")],
                    [q("D4", "close"), q("C4", "and"), h("B3", "warm")],
                    [q("C4", "Win"), q("D4", "ter"), q("E4", "night"), q("D4", "is")],
                    [q("C4", "long"), q("B3", "but"), h("A3", "kind")],
                    [q("G3", "Stay"), q("A3", "and"), q("B3", "sing"), q("A3", "un")],
                    [h("G3", "til"), h("C4", "dawn")],
                ),
            ),
        ],
    )

    write_song(
        "field-song",
        "Field Song",
        "Adele Brooks",
        "G",
        [
            (
                "unison",
                "Unison",
                bars(
                    [q("G4", "Walk"), q("A4", "the"), q("B4", "field"), q("A4", "at")],
                    [q("G4", "morn"), q("E4", "ing"), h("D4", "light")],
                    [q("D4", "Grass"), q("E4", "is"), q("G4", "cool"), q("A4", "and")],
                    [q("B4", "sky"), q("A4", "is"), h("G4", "clear")],
                    [q("B4", "Sing"), q("B4", "the"), q("A4", "work"), q("G4", "we")],
                    [q("A4", "share"), q("G4", "to"), h("E4", "day")],
                    [q("D4", "Then"), q("E4", "go"), q("G4", "home"), q("A4", "to")],
                    [h("A4", "geth"), h("G4", "er")],
                ),
            ),
        ],
    )

    write_song(
        "market-day",
        "Market Day",
        "Hugo Maren",
        "C",
        [
            (
                "soprano",
                "Soprano",
                bars(
                    [q("G4", "Come"), q("A4", "to"), q("G4", "mar"), q("E4", "ket")],
                    [q("F4", "while"), q("G4", "the"), h("C5", "bells")],
                    [q("C5", "ring"), q("B4", "a"), q("A4", "cross"), q("G4", "the")],
                    [q("A4", "square"), q("G4", "at"), h("E4", "noon")],
                    [q("E4", "Bread"), q("F4", "and"), q("G4", "ap"), q("A4", "ples")],
                    [q("G4", "fill"), q("F4", "the"), h("E4", "stalls")],
                    [q("D4", "Friends"), q("E4", "will"), q("F4", "meet"), q("E4", "us")],
                    [h("D4", "there"), h("C4", ".")],
                ),
            ),
            (
                "alto",
                "Alto",
                bars(
                    [q("E4", "Come"), q("F4", "to"), q("E4", "mar"), q("C4", "ket")],
                    [q("D4", "while"), q("E4", "the"), h("G4", "bells")],
                    [q("G4", "ring"), q("G4", "a"), q("F4", "cross"), q("E4", "the")],
                    [q("F4", "square"), q("E4", "at"), h("C4", "noon")],
                    [q("C4", "Bread"), q("D4", "and"), q("E4", "ap"), q("F4", "ples")],
                    [q("E4", "fill"), q("D4", "the"), h("C4", "stalls")],
                    [q("B3", "Friends"), q("C4", "will"), q("D4", "meet"), q("C4", "us")],
                    [h("B3", "there"), h("C4", ".")],
                ),
            ),
            (
                "tenor",
                "Tenor",
                bars(
                    [q("C4", "Come"), q("C4", "to"), q("C4", "mar"), q("G3", "ket")],
                    [q("A3", "while"), q("B3", "the"), h("C4", "bells")],
                    [q("E4", "ring"), q("D4", "a"), q("C4", "cross"), q("C4", "the")],
                    [q("C4", "square"), q("B3", "at"), h("G3", "noon")],
                    [q("G3", "Bread"), q("A3", "and"), q("B3", "ap"), q("C4", "ples")],
                    [q("C4", "fill"), q("A3", "the"), h("G3", "stalls")],
                    [q("G3", "Friends"), q("G3", "will"), q("A3", "meet"), q("G3", "us")],
                    [h("G3", "there"), h("C4", ".")],
                ),
            ),
        ],
    )

    write_song(
        "starlit-alleluia",
        "Starlit Alleluia",
        "Priya Raman",
        "D",
        [
            (
                "soprano",
                "Soprano",
                bars(
                    [q("A4", "Al"), q("B4", "le"), q("A4", "lu"), q("F#4", "ia")],
                    [q("G4", "stars"), q("A4", "are"), h("D5", "bright")],
                    [q("D5", "Lift"), q("C#5", "the"), q("B4", "song"), q("A4", "a")],
                    [q("B4", "bove"), q("A4", "the"), h("F#4", "hill")],
                    [q("F#4", "Night"), q("G4", "is"), q("A4", "calm"), q("B4", "and")],
                    [q("A4", "wide"), q("G4", "and"), h("F#4", "still")],
                    [q("E4", "Al"), q("F#4", "le"), q("G4", "lu"), q("A4", "ia")],
                    [h("A4", "now"), h("D4", ".")],
                ),
            ),
            (
                "alto",
                "Alto",
                bars(
                    [q("F#4", "Al"), q("G4", "le"), q("F#4", "lu"), q("D4", "ia")],
                    [q("E4", "stars"), q("F#4", "are"), h("A4", "bright")],
                    [q("A4", "Lift"), q("A4", "the"), q("G4", "song"), q("F#4", "a")],
                    [q("G4", "bove"), q("F#4", "the"), h("D4", "hill")],
                    [q("D4", "Night"), q("E4", "is"), q("F#4", "calm"), q("G4", "and")],
                    [q("F#4", "wide"), q("E4", "and"), h("D4", "still")],
                    [q("C#4", "Al"), q("D4", "le"), q("E4", "lu"), q("F#4", "ia")],
                    [h("E4", "now"), h("D4", ".")],
                ),
            ),
            (
                "tenor",
                "Tenor",
                bars(
                    [q("D4", "Al"), q("D4", "le"), q("D4", "lu"), q("A3", "ia")],
                    [q("B3", "stars"), q("D4", "are"), h("F#4", "bright")],
                    [q("F#4", "Lift"), q("E4", "the"), q("D4", "song"), q("D4", "a")],
                    [q("D4", "bove"), q("C#4", "the"), h("A3", "hill")],
                    [q("A3", "Night"), q("B3", "is"), q("D4", "calm"), q("D4", "and")],
                    [q("D4", "wide"), q("B3", "and"), h("A3", "still")],
                    [q("A3", "Al"), q("A3", "le"), q("B3", "lu"), q("C#4", "ia")],
                    [h("C#4", "now"), h("D4", ".")],
                ),
            ),
            (
                "bass",
                "Bass",
                bars(
                    [q("D3", "Al"), q("G3", "le"), q("D3", "lu"), q("D3", "ia")],
                    [q("E3", "stars"), q("F#3", "are"), h("D3", "bright")],
                    [q("D3", "Lift"), q("A3", "the"), q("G3", "song"), q("F#3", "a")],
                    [q("G3", "bove"), q("A3", "the"), h("D3", "hill")],
                    [q("D3", "Night"), q("D3", "is"), q("F#3", "calm"), q("G3", "and")],
                    [q("F#3", "wide"), q("E3", "and"), h("D3", "still")],
                    [q("A2", "Al"), q("D3", "le"), q("E3", "lu"), q("F#3", "ia")],
                    [h("A2", "now"), h("D3", ".")],
                ),
            ),
        ],
    )

    write_song(
        "two-by-two",
        "Two by Two",
        "Samir Cole",
        "G",
        [
            (
                "tenor",
                "Tenor",
                bars(
                    [q("D4", "Two"), q("D4", "by"), q("E4", "two"), q("D4", "we")],
                    [q("B3", "walk"), q("A3", "the"), h("G3", "lane")],
                    [q("G3", "Rain"), q("A3", "has"), q("B3", "left"), q("C4", "the")],
                    [q("B3", "stones"), q("A3", "a"), h("G3", "shine")],
                    [q("B3", "Keep"), q("C4", "the"), q("D4", "beat"), q("B3", "and")],
                    [q("C4", "keep"), q("B3", "the"), h("A3", "song")],
                    [q("G3", "Home"), q("A3", "is"), q("B3", "near"), q("A3", "and")],
                    [h("A3", "we"), h("G3", "go")],
                ),
            ),
            (
                "bass",
                "Bass",
                bars(
                    [q("G3", "Two"), q("G3", "by"), q("A3", "two"), q("G3", "we")],
                    [q("D3", "walk"), q("D3", "the"), h("G3", "lane")],
                    [q("G2", "Rain"), q("A2", "has"), q("B2", "left"), q("C3", "the")],
                    [q("D3", "stones"), q("D3", "a"), h("G2", "shine")],
                    [q("G3", "Keep"), q("G3", "the"), q("G3", "beat"), q("D3", "and")],
                    [q("E3", "keep"), q("D3", "the"), h("D3", "song")],
                    [q("C3", "Home"), q("D3", "is"), q("G3", "near"), q("D3", "and")],
                    [h("D3", "we"), h("G3", "go")],
                ),
            ),
        ],
    )

    print(f"Wrote sample scores to {OUT}")


if __name__ == "__main__":
    main()
