"""Run Audiveris on a PDF and collect the MusicXML it writes."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

DEFAULT_AUDIVERIS = Path(r"C:\Program Files\Audiveris\Audiveris.exe")


def find_audiveris() -> Path | None:
    configured = os.environ.get("AUDIVERIS_PATH")
    if configured:
        path = Path(configured)
        if path.exists():
            return path
    if DEFAULT_AUDIVERIS.exists():
        return DEFAULT_AUDIVERIS
    found = shutil.which("Audiveris") or shutil.which("audiveris")
    return Path(found) if found else None


def _collect_musicxml(output_dir: Path) -> Path:
    xml_files = sorted(output_dir.rglob("*.xml")) + sorted(output_dir.rglob("*.musicxml"))
    xml_files = [path for path in xml_files if path.name.lower() != "book.xml"]
    if xml_files:
        return xml_files[0]

    mxl_files = [path for path in sorted(output_dir.rglob("*.mxl")) if path.stat().st_size > 0]
    if not mxl_files:
        raise FileNotFoundError(
            "Audiveris finished, but no MusicXML file was written. "
            "The PDF may be a photo, a scan that is too faint, or not sheet music."
        )

    mxl_path = mxl_files[0]
    extract_dir = output_dir / "unzipped-mxl"
    extract_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(mxl_path) as archive:
        archive.extractall(extract_dir)

    extracted = [
        path
        for path in extract_dir.rglob("*")
        if path.suffix.lower() in {".xml", ".musicxml"} and path.name != "container.xml"
    ]
    if not extracted:
        raise FileNotFoundError("The Audiveris .mxl archive did not contain MusicXML.")
    return extracted[0]


def recognize_pdf(pdf_path: Path, work_dir: Path) -> Path:
    audiveris = find_audiveris()
    if audiveris is None:
        raise FileNotFoundError(
            "Audiveris was not found. Install Audiveris 5.11 or set AUDIVERIS_PATH "
            "to Audiveris.exe."
        )

    work_dir.mkdir(parents=True, exist_ok=True)
    command = [
        str(audiveris),
        "-batch",
        "-transcribe",
        "-export",
        "-output",
        str(work_dir),
        "--",
        str(pdf_path),
    ]
    completed = _run_audiveris(command)
    try:
        return _collect_musicxml(work_dir)
    except FileNotFoundError:
        if completed.returncode == 0:
            raise

    # Cover pages and notes pages have no staff lines. Audiveris marks those
    # sheets invalid and then stops before export, even when later pages worked.
    retry_sheets = _valid_sheet_selection(work_dir)
    omr_files = sorted(work_dir.glob("*.omr"))
    if retry_sheets and omr_files:
        retry = [
            str(audiveris),
            "-batch",
            "-export",
            "-sheets",
            retry_sheets,
            "-output",
            str(work_dir),
            "--",
            str(omr_files[0]),
        ]
        _run_audiveris(retry)
        return _collect_musicxml(work_dir)

    detail = (completed.stderr or completed.stdout or "Audiveris failed.").strip()
    raise RuntimeError(detail[:2000])


def _run_audiveris(command: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        command,
        capture_output=True,
        text=True,
        timeout=900,
        check=False,
    )


def _valid_sheet_selection(work_dir: Path) -> str | None:
    logs = sorted(work_dir.glob("*.log"))
    if not logs:
        return None
    text = "\n".join(path.read_text(encoding="utf-8", errors="ignore") for path in logs)
    sheet_count_match = re.search(r"(\d+) sheets in ", text)
    if not sheet_count_match:
        return None
    sheet_count = int(sheet_count_match.group(1))
    invalid = {
        int(match)
        for match in re.findall(r"Sheet source#(\d+) flagged as invalid", text)
    }
    valid = [number for number in range(1, sheet_count + 1) if number not in invalid]
    if not valid or len(valid) == sheet_count:
        return None
    return _sheet_ranges(valid)


def _sheet_ranges(numbers: list[int]) -> str:
    ranges: list[str] = []
    start = previous = numbers[0]
    for number in numbers[1:]:
        if number == previous + 1:
            previous = number
            continue
        ranges.append(str(start) if start == previous else f"{start}-{previous}")
        start = previous = number
    ranges.append(str(start) if start == previous else f"{start}-{previous}")
    return " ".join(ranges)
