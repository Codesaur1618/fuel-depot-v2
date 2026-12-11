import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FUEL_TYPES, FUEL_LABELS, TIME_WINDOWS, deliveryDates, isDeliveryDate,
  jamaicaToday, quantityError, scheduleError, secondaryContactError,
} from "../constants/delivery.ts";

for (const quantity of [100, 150, 200, 300, 400]) {
  test(`accepts ${quantity} litres`, () => assert.equal(quantityError(quantity), ""));
}
for (const quantity of [0, -100, 99, 401, 1000, NaN, Infinity]) {
  test(`rejects quantity ${quantity}`, () => assert.ok(quantityError(quantity)));
}

test("lists all five requested grades", () => {
  assert.equal(FUEL_TYPES.length, 5);
  assert.equal(new Set(FUEL_TYPES).size, 5);
  assert.equal(FUEL_LABELS.Diesel, "Automotive Diesel Oil (ADO)");
  assert.equal(FUEL_LABELS.ULSD, "Ultra Low Sulphur Diesel (ULSD)");
  for (const grade of [87, 90, 93]) assert.equal(FUEL_LABELS[`Petrol ${grade}`], `Petrol – ${grade} Octane`);
});

test("Friday advances to Monday, including across a year boundary", () => {
  assert.deepEqual(deliveryDates(3, "2027-12-31"), ["2028-01-03", "2028-01-04", "2028-01-05"]);
});
test("Saturday and Sunday never appear in the next delivery dates", () => {
  const dates = deliveryDates(20, "2026-11-13");
  assert.equal(dates[0], "2026-11-16");
  assert.ok(dates.every((date) => isDeliveryDate(date, "2026-11-13")));
});
test("rejects invalid, past, same-day and weekend delivery dates", () => {
  for (const date of ["", "bad", "2026-02-30", "2026-11-10", "2026-11-11", "2026-11-14", "2026-11-15"]) {
    assert.equal(isDeliveryDate(date, "2026-11-11"), false, date);
  }
  assert.ok(isDeliveryDate("2026-11-12", "2026-11-11"));
});
test("uses the Jamaica date near UTC midnight", () => {
  assert.equal(jamaicaToday(new Date("2026-11-12T02:00:00Z")), "2026-11-11");
});
test("accepts only the two requested time windows", () => {
  assert.deepEqual(Object.values(TIME_WINDOWS).map((w) => w.hours), ["10:00 AM – 1:00 PM", "2:00 PM – 5:00 PM"]);
  const future = deliveryDates(1)[0];
  for (const window of ["morning", "afternoon"]) assert.equal(scheduleError(future, window), "");
  for (const window of [undefined, "evening", "toString", ""]) assert.ok(scheduleError(future, window));
  assert.ok(scheduleError(undefined, "morning"));
});
test("secondary contact is optional and permits formatted phone numbers", () => {
  for (const phone of [undefined, "", "   ", "+1 (876) 555-0101", "8765550101"]) {
    assert.equal(secondaryContactError(phone), "");
  }
  for (const phone of ["123", "call me", "8765550101xyz", "1234567890123456", "++18765550101"]) {
    assert.ok(secondaryContactError(phone));
  }
});
