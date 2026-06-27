# cron-explain-cli

Zero-dependency **5-field cron expression explainer (English & Bahasa Indonesia)** and **next-run schedule simulator** for Node.js and DevOps workflows.

## Features

- **Zero Dependencies** — Pure ES Modules on Node.js 18+.
- **Bilingual Output (`en` & `id`)** — Translates complex cron schedules into clear English or Bahasa Indonesia.
- **Full 5-Field Cron + Macros** — Supports `*`, `*/n`, ranges (`9-17`), lists (`1,15`), named months (`JAN`–`DEC`), weekdays (`SUN`–`SAT`), and `@daily`/`@hourly`/`@weekly`/`@monthly`/`@yearly`.
- **Upcoming Run Simulator** — Computes the exact next `N` scheduled execution timestamps in Local time or `--utc`.
- **JSON Output** — Pipe directly into CI scripts or monitoring dashboards.

## Quick Start

```bash
# English explanation + next 5 runs
node bin/cron-explain.js "*/15 9-17 * * 1-5"

# Bahasa Indonesia explanation
node bin/cron-explain.js "*/15 9-17 * * 1-5" --lang id --next 3

# JSON output in UTC
node bin/cron-explain.js "@daily" --utc --json
```

### Example Output

```text
Expression : */15 9-17 * * 1-5
Meaning    : Setiap 15 menit, antara pukul 09:00 hingga 17:59, setiap hari kerja (Senin–Jumat)

Next 3 run(s) (UTC):
  1. 2026-06-01T09:00:00.000Z
  2. 2026-06-01T09:15:00.000Z
  3. 2026-06-01T09:30:00.000Z
```

## Programmatic API

```js
import { explainCron, getNextRuns, validateCron } from "cron-explain-cli";

validateCron("0 2 * * 1-5");               // { valid: true, error: null }
explainCron("0 2 * * 1-5", { lang: "id" }); // "Pada pukul 02:00, setiap hari kerja (Senin–Jumat)"
getNextRuns("0 2 * * 1-5", 3, new Date(), { utc: true });
```

## Running Tests

```bash
npm test
```

## License

MIT © 2026 Indra Setya Ari Irawan
