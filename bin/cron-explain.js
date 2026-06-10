#!/usr/bin/env node
import { explainCron, getNextRuns, parseCron } from "../src/index.js";

function usage() {
  console.log(`cron-explain — Human-readable cron explainer & next-run simulator

Usage:
  cron-explain "<expression>" [options]

Options:
  --lang <en|id>   Output language: English (en) or Indonesian (id) [default: en]
  --next <N>       Number of upcoming execution times to simulate [default: 5]
  --utc            Compute next runs in UTC instead of local timezone
  --json           Emit machine-readable JSON output
  -h, --help       Show help message

Examples:
  cron-explain "*/15 9-17 * * 1-5" --lang id --next 5
  cron-explain "@daily" --utc --json
`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    usage();
    process.exit(0);
  }

  let expr = "";
  let lang = "en";
  let nextCount = 5;
  let utc = false;
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--lang" && args[i + 1]) {
      lang = args[++i];
    } else if (a === "--next" && args[i + 1]) {
      nextCount = Math.max(0, Number(args[++i]) || 0);
    } else if (a === "--utc") {
      utc = true;
    } else if (a === "--json") {
      asJson = true;
    } else if (!a.startsWith("-")) {
      expr = expr ? `${expr} ${a}` : a;
    }
  }

  try {
    const parsed = parseCron(expr);
    const description = explainCron(expr, { lang });
    const runs = nextCount > 0 ? getNextRuns(expr, nextCount, new Date(), { utc }) : [];

    if (asJson) {
      console.log(
        JSON.stringify(
          {
            expression: parsed.expression,
            expanded: parsed.expanded,
            lang,
            description,
            next_runs: runs.map((d) => d.toISOString()),
          },
          null,
          2
        )
      );
      return;
    }

    console.log(`Expression : ${parsed.expression}`);
    if (parsed.expanded !== parsed.expression) {
      console.log(`Expanded   : ${parsed.expanded}`);
    }
    console.log(`Meaning    : ${description}`);
    if (runs.length > 0) {
      console.log(`\nNext ${runs.length} run(s) (${utc ? "UTC" : "Local"}):`);
      runs.forEach((d, idx) => {
        const formatted = utc ? d.toISOString() : d.toString();
        console.log(`  ${idx + 1}. ${formatted}`);
      });
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
