"""HTTP API for Choir Studio music processing.

Start this from D:\\code\\choir:

    python -m uvicorn backend.api:app --reload --port 8000
"""

from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.part_extractor import extract_parts
from backend.score_processor import find_audiveris, recognize_pdf

app = FastAPI(title="Choir Studio processing")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str | bool]:
    audiveris = find_audiveris()
    return {
        "ok": True,
        "audiveris": bool(audiveris),
        "audiverisPath": str(audiveris) if audiveris else "",
    }


@app.post("/process")
async def process_score(file: UploadFile = File(...)) -> JSONResponse:
    filename = file.filename or "score.pdf"
    suffix = Path(filename).suffix.lower()
    if suffix not in {".pdf", ".xml", ".musicxml", ".mxl"}:
        raise HTTPException(status_code=400, detail="Upload a PDF or MusicXML file.")

    work_dir = Path(tempfile.mkdtemp(prefix="choir-studio-"))
    try:
        source = work_dir / f"source{suffix}"
        source.write_bytes(await file.read())

        if suffix == ".pdf":
            musicxml_path = recognize_pdf(source, work_dir / "omr")
        elif suffix == ".mxl":
            import zipfile

            unzipped = work_dir / "mxl"
            unzipped.mkdir()
            with zipfile.ZipFile(source) as archive:
                archive.extractall(unzipped)
            candidates = [
                path
                for path in unzipped.rglob("*")
                if path.suffix.lower() in {".xml", ".musicxml"} and path.name != "container.xml"
            ]
            if not candidates:
                raise HTTPException(status_code=400, detail="The .mxl file had no MusicXML.")
            musicxml_path = candidates[0]
        else:
            musicxml_path = source

        parts_dir = work_dir / "parts"
        parts = extract_parts(musicxml_path, parts_dir)
        payload_parts = []
        for part in parts:
            payload_parts.append(
                {
                    "id": part["id"],
                    "name": part["name"],
                    "musicxml": Path(part["musicxml"]).read_text(encoding="utf-8"),
                    "midiBase64": _b64(Path(part["midi"]).read_bytes()),
                }
            )

        return JSONResponse(
            {
                "musicxml": musicxml_path.read_text(encoding="utf-8"),
                "parts": payload_parts,
            }
        )
    except HTTPException:
        raise
    except Exception as error:  # noqa: BLE001 - return a readable processing error
        raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


def _b64(data: bytes) -> str:
    import base64

    return base64.b64encode(data).decode("ascii")
