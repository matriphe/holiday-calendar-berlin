import assert from "node:assert/strict";
import { test } from "node:test";
import { makeCalendar, parseBerlinCalendars } from "../src/holidays.ts";

const page = `
<table>
  <tr><th>Holiday</th><th>Date</th></tr>
  <tr><td>New Year's Day</td><td>January 01, 2027 (Friday)</td></tr>
  <tr><td>International Women&#39;s Day</td><td>March 08, 2027 (Monday)</td></tr>
  <tr><td>Good Friday</td><td>March 26, 2027 (Friday)</td></tr>
  <tr><td>Easter Monday</td><td>March 29, 2027 (Monday)</td></tr>
  <tr><td>Labour Day</td><td>May 01, 2027 (Saturday)</td></tr>
  <tr><td>Ascension Day</td><td>May 6, 2027 (Thursday)</td></tr>
  <tr><td>Whit Monday</td><td>May 17, 2027 (Monday)</td></tr>
  <tr><td>Day of German Unity</td><td>October 03, 2027 (Sunday)</td></tr>
  <tr><td>Christmas Day</td><td>December 25, 2027 (Saturday)</td></tr>
  <tr><td>Boxing Day</td><td>December 26, 2027 (Sunday)</td></tr>
  <tr><td>Winter holidays</td><td>February 01 - February 06, 2027</td></tr>
  <tr><td>Easter holidays</td><td>March 22 - April 2, 2027</td></tr>
  <tr><td>No classes</td><td>May 07, 2027</td></tr>
  <tr><td>Pentecost holiday</td><td>May 18 and May 19, 2027</td></tr>
  <tr><td>Summer holidays</td><td>July 1 - August 14, 2027</td></tr>
  <tr><td>Autumn holidays</td><td>October 11 - October 23, 2027</td></tr>
  <tr><td>Christmas holidays 2027/28</td><td>December 22, 2027 - December 31, 2027</td></tr>
  <tr><td>Christmas holidays 2026/27</td><td>December 23, 2026 - January 02, 2027</td></tr>
  <tr><td>School trip</td><td>May 10, 2027</td></tr>
</table>`;

test("extracts distinct public and school calendars, excluding unrelated school dates", () => {
  const { publicHolidays, schoolHolidays } = parseBerlinCalendars(page);
  assert.equal(publicHolidays.length, 14);
  assert.deepEqual(publicHolidays.find(({ name }) => name === "New Year's Day"), {
    start: "2027-01-01", end: "2027-01-02", name: "New Year's Day",
  });
  assert.deepEqual(publicHolidays.find(({ name }) => name === "Christmas Eve (Half Day)"), {
    start: "2026-12-24", end: "2026-12-25", name: "Christmas Eve (Half Day)",
    startTime: "12:00:00", endTime: "00:00:00",
  });
  assert.deepEqual(publicHolidays.find(({ name }) => name === "New Year's Eve (Half Day)"), {
    start: "2026-12-31", end: "2027-01-01", name: "New Year's Eve (Half Day)",
    startTime: "12:00:00", endTime: "00:00:00",
  });
  assert.equal(schoolHolidays.length, 8);
  assert.deepEqual(schoolHolidays[0], { start: "2026-12-23", end: "2027-01-03", name: "Christmas holidays 2026/27" });
  assert.deepEqual(schoolHolidays.find(({ name }) => name === "Winter holidays"), {
    start: "2027-02-01", end: "2027-02-07", name: "Winter holidays",
  });
  assert.deepEqual(schoolHolidays.find(({ name }) => name === "Pentecost holiday"), {
    start: "2027-05-18", end: "2027-05-20", name: "Pentecost holiday",
  });
  assert.equal(schoolHolidays.some(({ name }) => name === "School trip"), false);
});

test("writes multi-day all-day events with an exclusive end date", () => {
  const ics = makeCalendar("Berlin School Holidays", [
    { start: "2027-12-31", end: "2028-01-01", name: "Year End, observed" },
  ], new Date("2026-01-02T03:04:05Z"));
  assert.match(ics, /X-WR-CALNAME:Berlin School Holidays/);
  assert.match(ics, /METHOD:PUBLISH\r\nX-WR-CALNAME:Berlin School Holidays\r\nX-WR-TIMEZONE:Europe\/Berlin\r\nX-WR-CALDESC:School holidays in Berlin/);
  assert.match(ics, /DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101/);
  assert.match(ics, /DTSTAMP:20260102T030405Z\r\nDTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101\r\nCLASS:PUBLIC\r\nCREATED:20260102T030405Z\r\nDESCRIPTION:School holiday in Berlin\r\nLAST-MODIFIED:20260102T030405Z\r\nSEQUENCE:0\r\nSTATUS:CONFIRMED/);
  assert.match(ics, /SUMMARY:Year End\\, observed/);
  assert.match(ics, /TRANSP:TRANSPARENT/);
  assert.equal(ics.endsWith("END:VCALENDAR\r\n"), true);
});

test("writes half-day events with Berlin local times", () => {
  const ics = makeCalendar("Berlin Public Holidays", [
    {
      start: "2027-12-31", end: "2028-01-01", name: "New Year's Eve (Half Day)",
      startTime: "12:00:00", endTime: "00:00:00",
    },
  ]);
  assert.match(ics, /DTSTART;TZID=Europe\/Berlin:20271231T120000\r\nDTEND;TZID=Europe\/Berlin:20280101T000000/);
});
