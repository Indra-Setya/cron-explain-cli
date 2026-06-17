import test from "node:test";
import assert from "node:assert/strict";
import { explainCron, getNextRuns, parseCron, validateCron } from "../src/index.js";

test("parseCron expands macros and aliases", () => {
  const daily = parseCron("@daily");
  assert.equal(daily.expanded, "0 0 * * *");
  assert.deepEqual(daily.minute.values, [0]);
  assert.deepEqual(daily.hour.values, [0]);

  const named = parseCron("30 8 * JAN,DEC MON-FRI");
  assert.deepEqual(named.month.values, [1, 12]);
  assert.deepEqual(named.dow.values, [1, 2, 3, 4, 5]);
});

test("explainCron renders accurate English and Indonesian descriptions", () => {
  assert.equal(
    explainCron("*/15 9-17 * * 1-5", { lang: "en" }),
    "Every 15 minutes, between 09:00 and 17:59, Monday through Friday"
  );
  assert.equal(
    explainCron("*/15 9-17 * * 1-5", { lang: "id" }),
    "Setiap 15 menit, antara pukul 09:00 hingga 17:59, setiap hari kerja (Senin–Jumat)"
  );
  assert.equal(
    explainCron("0 2 * * 0", { lang: "id" }),
    "Pada pukul 02:00, setiap hari Minggu"
  );
});

test("getNextRuns simulates upcoming UTC runs accurately", () => {
  const base = new Date("2026-06-01T08:50:00.000Z"); // Monday
  const runs = getNextRuns("*/15 9-10 * * 1-5", 3, base, { utc: true });
  assert.deepEqual(
    runs.map((d) => d.toISOString()),
    [
      "2026-06-01T09:00:00.000Z",
      "2026-06-01T09:15:00.000Z",
      "2026-06-01T09:30:00.000Z",
    ]
  );
});

test("validateCron rejects malformed expressions", () => {
  assert.equal(validateCron("0 0 * * *").valid, true);
  assert.equal(validateCron("99 * * * *").valid, false);
  assert.equal(validateCron("* * *").valid, false);
  assert.equal(validateCron("*/0 * * * *").valid, false);
});
