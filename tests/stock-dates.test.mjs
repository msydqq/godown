import assert from "node:assert/strict";
import test from "node:test";
import { formatRecordTime, getDatePresetRange } from "../src/lib/stock.ts";

const beforeNewYear = new Date("2026-12-31T15:59:59Z");
const newYear = new Date("2026-12-31T16:00:00Z");
const range = (startDate, endDate = startDate) => ({ startDate, endDate });

test("今天和本月在北京时间元旦零点切换", () => {
  assert.deepEqual(getDatePresetRange("today", beforeNewYear), range("2026-12-31"));
  assert.deepEqual(getDatePresetRange("today", newYear), range("2027-01-01"));
  assert.deepEqual(getDatePresetRange("month", beforeNewYear), range("2026-12-01", "2026-12-31"));
  assert.deepEqual(getDatePresetRange("month", newYear), range("2027-01-01"));
});

test("其他日期预设也使用北京时间，且支持跨月和闰年", () => {
  assert.deepEqual(getDatePresetRange("all", newYear), range(""));
  assert.deepEqual(getDatePresetRange("7d", newYear), range("2026-12-26", "2027-01-01"));
  assert.deepEqual(getDatePresetRange("30d", newYear), range("2026-12-03", "2027-01-01"));
  assert.deepEqual(getDatePresetRange("lastMonth", newYear), range("2026-12-01", "2026-12-31"));
  assert.deepEqual(
    getDatePresetRange("lastMonth", new Date("2028-02-29T16:00:00Z")),
    range("2028-02-01", "2028-02-29"),
  );
});

test("记录上的今天和昨天标签与筛选一致", () => {
  assert.equal(formatRecordTime("2026-12-31 23:59:59", beforeNewYear), "今天 23:59");
  assert.equal(formatRecordTime("2026-12-31 23:59:59", newYear), "昨天 23:59");
  assert.equal(formatRecordTime("2027-01-01 00:00:00", newYear), "今天 00:00");
  assert.equal(formatRecordTime("2026-12-30 12:00:00", newYear), "2026-12-30");
});
