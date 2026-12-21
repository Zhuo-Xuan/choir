"""Draw a simple original one-staff score as a PDF for Audiveris testing."""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "data" / "test-score.pdf"


def main() -> None:
    image = Image.new("RGB", (1200, 400), "white")
    draw = ImageDraw.Draw(image)
    top = 160
    for line in range(5):
        y = top + line * 16
        draw.line((80, y, 1120, y), fill="black", width=2)
    # Very rough note heads on the staff so Audiveris has something to see.
    for x, y in ((220, top + 32), (340, top + 16), (460, top + 24), (580, top + 8), (700, top + 40)):
        draw.ellipse((x, y, x + 18, y + 14), fill="black")
        draw.line((x + 16, y + 6, x + 16, y - 40), fill="black", width=2)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT, "PDF", resolution=150)
    print(OUT)


if __name__ == "__main__":
    main()
