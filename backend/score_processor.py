"""Run Audiveris on a PDF and collect the MusicXML it writes."""

from __future__ import annotations

import os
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

    mxl_files = sorted(output_dir.rglob("*.mxl"))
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
    completed = subprocess.run(
        command,
        capture_output=True,
        text=True,
        timeout=900,
        check=False,
    )
    if completed.returncode != 0:
        detail = (completed.stderr or completed.stdout or "Audiveris failed.").strip()
        raise RuntimeError(detail[:2000])
    return _collect_musicxml(work_dir)
