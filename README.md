# Pulseboard business frontend

Vanilla HTML, CSS and JavaScript; no npm or build step is required.

From the project root, start the full local app with:

```sh
.venv/bin/python scripts/dev.py
```

Open http://127.0.0.1:8080, choose **Use demo account**, then **Sign in**. The research workspace combines the 201-review itel and 1,532-review Nivea cases for demonstration. Their common seller has not been established.

Forecasts appear automatically: there is no model picker or backtest action. **Refresh forecast** is optional; new data triggers a refit. Recent historical error is shown with its selection limitation.

The business **Overview** combines review-weighted metrics, historical charts and a business feedback outlook. **Products** opens individual dashboards with their own reviews, imports, forecasts and Jumia tracking settings. Register a separate business to try imports without changing the research cases. Imports require a product, retain original dates and stars, and skip repeated source IDs within that product. Synthetic fixtures in [samples](samples) are intended for testing.

Authentication is required for business data. Business owners sign in by email. Administrators have a separate [admin sign-in](admin.html) using their username; the old default `admin` / `admin` works only from loopback in the local backend environment, and cannot override a stored admin password. Automatic collection runs through the backend worker and starts disabled for the research products. The dashboard checks for completed worker updates every 30 seconds when a product has tracking enabled.

The launcher supplies its local API address. For Herd, `config.js` defaults to `http://Backend.test/api`; set `window.PULSEBOARD_API_BASE` before loading `src/main.js` to override it.

See the [testing guide](../docs/TESTING_THE_APP.md) for setup and [business workspace guide](../docs/BUSINESS_WORKSPACES.md) for authentication, data migration and monitoring details. Forecasts describe review activity and customer ratings; sales and profit require later data.

## Updating frontend assets

The launcher refreshes content hashes on local CSS/JS links in both HTML entry pages. Browsers then request the matching asset revision rather than combining new JavaScript with cached old chart styles. If editing files while the launcher remains running, run `python3 Frontend/scripts/version_assets.py` from the project root, then reload the browser normally. Existing login sessions are retained.

## From a graph to its reviews

Click or tap a historical point to open weekly reviews, or focus the chart, inspect with arrow keys and press Enter. Sentiment opens only the original scored reviews contributing to that point, with lowest scores first; rating opens original star-rated reviews. Business points include all products, and product points keep their product selected. The review page shows the Lagos calendar week, product names, original text/stars and compound scores. Product/sentiment filters, pagination and reloads preserve the period in the URL. Forecast bars remain estimate tooltips.
