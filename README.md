# Pulseboard frontend mockup

This is a vanilla HTML, CSS, and JavaScript mockup. It has no npm or build step.

## Run it

1. Make sure Herd is running and the Laravel site is available at `http://Backend.test`.
2. Open `Frontend/index.html` directly in your browser.

The frontend calls `http://Backend.test/api` by default. Local CORS support is configured in `Backend/config/cors.php`. To use another API URL, change `window.PULSEBOARD_API_BASE` before `src/main.js` in `index.html`.

When there are no businesses, choose **Create a business** in the business selector. The admin modal accepts the fallback credentials `admin` / `admin`, then creates the business through the protected admin API.

For a quick Pidgin test, choose the batch file [sample-batch-pidgin.json](sample-batch-pidgin.json) in the import panel after selecting a business.

For a larger mixed-language run, choose [sample-batch-260-mixed.json](sample-batch-260-mixed.json). It contains 260 English, Nigerian Pidgin, and mixed-language records with short, medium, and long text samples.

Large dated sentiment profiles are available: [positive-heavy](sample-batch-positive-heavy-260.json), [negative-heavy](sample-batch-negative-heavy-260.json), [neutral-heavy](sample-batch-neutral-heavy-260.json), and [balanced](sample-batch-balanced-260.json). Each contains 260 English/Pidgin reviews dated across April 24 to October 23, 2026.

The fixtures can be regenerated with [generate-batch-fixtures.py](generate-batch-fixtures.py).

The batch panel spreads records without `reviewed_at` across the previous 12 weeks by default, so the weekly trend chart has multiple periods. Use **Evenly** for repeatable test data or **Randomly** for a less uniform distribution. Uncheck that option when you want undated records to use the current date.