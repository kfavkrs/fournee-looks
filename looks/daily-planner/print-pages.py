#!/usr/bin/env python3
"""Blank Daily Planner pages (header only), two to a side, for 2-sided letter paper. See PRINTING.md.
Usage: python3 print-pages.py 2027-01-05 2027-01-16 [output folder]     Needs Google Chrome and pypdf."""
import subprocess, sys, tempfile
from datetime import date, timedelta
from pathlib import Path
from pypdf import PdfReader, PdfWriter, Transformation
from pypdf.generic import DictionaryObject, NameObject

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# back of a leaf: month bar on the left, so it is always on the outside edge
BACK = "<style>.page{padding-right:0!important;padding-left:var(--u)}.page::after{right:auto!important;left:0}.page>.rules{left:var(--u)!important}</style>\n"


def swap(s, old, new):
    if s.count(old) != 1:
        sys.exit(f"index.html has changed; can't find: {old}")
    return s.replace(old, new)


def main():
    start, end = date.fromisoformat(sys.argv[1]), date.fromisoformat(sys.argv[2])
    folder = Path(sys.argv[3] if len(sys.argv) > 3 else "~/Downloads").expanduser()
    if end < start:
        sys.exit("The end date is before the start date.")
    count = (end - start).days + 1
    count += -count % 4                                   # always finish the last sheet
    days = [start + timedelta(n) for n in range(count)]
    src = (Path(__file__).parent / "index.html").read_text()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp, pages = Path(tmp), []
        for n, d in enumerate(days):
            s = swap(src, "  go(plus(new Date(), 0));\n})();", f"  go(new Date({d.year},{d.month - 1},{d.day}));\n}})();")
            s = swap(s, "fold(was !== 'shut')", "fold(false)")
            if n % 2:
                s = swap(s, '<nav class="bar"', BACK + '<nav class="bar"')
            html, pdf = tmp / f"{n}.html", tmp / f"{n}.pdf"
            html.write_text(s)
            subprocess.run([CHROME, "--headless=new", f"--user-data-dir={tmp / 'profile'}", "--no-pdf-header-footer",
                            "--virtual-time-budget=8000", f"--print-to-pdf={pdf}", html.as_uri()], check=True, stderr=subprocess.DEVNULL)
            r = PdfReader(pdf)
            if len(r.pages) != 1:
                sys.exit(f"{d} came out as {len(r.pages)} pages")
            pages.append(r.pages[0])
        w, sheets = PdfWriter(), count // 4
        for k in range(sheets):
            a, b = 2 * k, 2 * (k + sheets)                # left leaf, right leaf: cut the stack, left pile goes on top
            front = w.add_blank_page(792, 612)
            front.merge_page(pages[a])
            front.merge_transformed_page(pages[b], Transformation().translate(396, 0))
            back = w.add_blank_page(792, 612)             # turned over for a long-edge flip
            back.merge_transformed_page(pages[a + 1], Transformation().rotate(180).translate(396, 612))
            back.merge_transformed_page(pages[b + 1], Transformation().rotate(180).translate(792, 612))
        w._root_object[NameObject("/ViewerPreferences")] = DictionaryObject({
            NameObject("/Duplex"): NameObject("/DuplexFlipLongEdge"), NameObject("/PrintScaling"): NameObject("/None")})
        w.add_metadata({"/Title": f"Daily Planner {days[0]} to {days[-1]}"})
        out = folder / f"{days[0]} to {days[-1]:%m-%d} Daily Planner Pages (Print 2-Sided).pdf"
        if out.exists():
            sys.exit(f"Already there, not replaced: {out}")
        w.write(out)
    print(out, f"({sheets} sheets)")


main()
