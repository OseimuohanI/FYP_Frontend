# Synthetic demonstration reviews

These JSON files are hand-written/generated samples for testing the dashboard import. They are not real collected reviews or evidence of model accuracy.

The original filenames and contents have been preserved. The profile names describe their intended use; known distribution limitations are documented in `../../docs/PROJECT_GUIDE.md`.

Regenerate the four profile fixtures from the project root with:

```bash
.venv/bin/python Frontend/scripts/generate_batch_fixtures.py
```

Real Jumia collections are under `../../Scraper/data/collections/`. The first real import is `itel-power-station/import-001.json` in that directory.
