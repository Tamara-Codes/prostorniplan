# Knowledge-base build scripts

Scripts that turn the downloaded Rijeka plan files into one clean, current text per plan
(output lives in the project files under `kb/text/`, not in this repo).

- `colext.py`: column-aware text extraction from gazette PDFs (pymupdf), diacritic fixes, slicing one decision out of a gazette issue.
- `consolidate.py`: applies an amendment decision ("Odluka o izmjenama i dopunama") to a base text: whole-article replacements, new/deleted articles, word swaps; anything else is attached to the article as a marked note. Writes a change report.
- `run_ppug.py`, `run_gup.py`, `run_dpu.py`: drivers per plan. `manual/` holds hand-written edits for the PPUG and GUP 2023 amendments.
- `build_outputs.py`: writes `kb/text/*.txt`, change lists and the manifest.
- `cells.py`, `diracje_build.py`: grid-based OCR of scanned tables (OpenCV + Tesseract `hrv`), with kig/kis cross-checks.
