# Synthetic demonstration reviews

These JSON files are hand-written/generated samples for testing the dashboard import. They are not real collected reviews or evidence of model accuracy.

The original filenames and contents have been preserved. Profile names describe their intended demonstrations; they do not guarantee measured sentiment balance. These repeated synthetic sentences must not be used as a forecasting dataset or sentiment accuracy benchmark. The original planning notes are preserved in the parent project’s `_archive/cleanup-2026-11-17/docs/PROJECT_GUIDE.md`.

Regenerate the four profile fixtures from the project root with:

```bash
.venv/bin/python Frontend/scripts/generate_batch_fixtures.py
```

Real Jumia collections are under `../../Scraper/data/collections/`. The first real import is `itel-power-station/import-001.json` in that directory.
