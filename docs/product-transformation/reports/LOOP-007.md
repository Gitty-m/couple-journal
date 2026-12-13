# LOOP-007 · Hebrew calendar

- Date: 2026-12-13
- Status set: DONE. Three commits by the spec: the Hebrew dates, the yearly events, the holidays
- Commits: `36fd173` (the Hebrew dates), `e977a27` (yearly events), and the commit that closes this report (holidays)

## What changed
**1. Hebrew dates.** The month shows the Hebrew day with each number and the Hebrew months under its title. The week, the day and the event form show the Hebrew date. "תאריכים עבריים" in the settings switches them off, on that device only.

**2. Yearly by the Hebrew date.** In the event form, "חוזר כל שנה" offers "לפי התאריך הלועזי" or "לפי התאריך העברי", and for the Hebrew one "היה אחרי השקיעה". The calendar, the events list, the strip and the count of years all follow it. Adar, the 30th of a short month and years with two or no occurrences are handled in `hebrewReturn` and `hebrewOccurrences`.

**3. Holidays.** 21 names of the Israeli calendar, with the days that move away from Shabbat. In a wide month and in the week they are quiet violet text; in a narrow month a thin violet line, and the day's agenda names the holiday. The day button's accessible name includes it. They are never in the events list. The same switch, now "תאריכים עבריים וחגים", turns them off.

## Migrations and dependencies
`0015-event-calendar.js`: `events.calendar` (`gregorian` by default) and `events.after_sunset` (false). Every event from before stays as it was. Tested down and up again with rows in place: data and indexes are the same.

## Verification
- `utils/hebrewDate.js` gives what `Intl` gives for every day from 1950 to 2100, and comes back to the same day. 6 unit tests.
- A browser test in four projects: the month, the week and the form, and the switch, which is remembered.
- The accessibility tests pass with the Hebrew dates on. Looked at the month and the week at 360px and 1440px, and at the settings.
- Part 2: 6 unit tests, 3 API tests and a browser test in four projects (create by the Hebrew date after sunset, see it on 23.3.2027, open it again). Looked at the form and the events list on a phone and a computer.
- Part 3: 4 unit tests (every date in the spec, eight days of Hanukkah in ten years, יום העצמאות on Tuesday to Thursday for 30 years) and a browser test in four projects. Violet text is 4.9:1 on a selected day, 5.6:1 on white. Looked at the month and the week on a phone and a computer, with events beside the holidays.

## Deviations from the spec
- On phones the Hebrew day is under the number rather than beside it: a cell is about 41px wide.

## Discovered
- While writing part 2, editing an event saved nothing but the calendar fields (Sequelize's `update` writes only the keys it's given). The existing API test caught it before any commit.
- An event on the evening of Rosh Hashanah was missing from the day view of its own date. Fixed, with a test.

## Pending
Nothing.
