# Biddit+

A hackathon concept for two new tabs in a Biddit-style course planner:

- **Bid Coach** rehearses an HSG course-bidding round before you enter bids in Compass. Rank the courses you care about, set a points budget and move the demand slider to see which courses still fit. The stress test explains timetable clashes and budget pressure, and each course shows whether its model bid is below, within or above its (sample) past prices.
- **Friends** lets you share your plan as a link and see which courses your friends picked, so you can take classes together. The plan is stored inside the link, so no server or login is needed; bids are only shared if you opt in.

The left sidebar is a filterable sample course catalog (subject, ECTS, language, free day, search). **Course Details** shows a course's meetings, past prices and which friends picked it.

## Files

- `engine.mjs`, `debrief.mjs`, `editor.mjs`: bidding model, stress test and course editor
- `catalog.mjs`: fictional course catalog with sample past prices
- `friends.mjs`: share-link encoding and friends storage
- `app.mjs`: page logic; `shell.css`: Biddit-style layout

## Run locally

From this directory, start a local web server.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). The app runs in the browser and saves the plan on the current device. It has no package dependencies or build step.

## Run the tests

With Node.js 20 or later, run the built-in test runner from the project root.

```sh
node --test
```

## How the rehearsal works

The model visits the shortlist in priority order. For each course, it rounds the adjusted estimated bid up to a whole point. It includes the course when the remaining budget covers that bid and all its meetings fit alongside higher-ranked selections. A skipped course leaves its points available for the next course.

Sample courses, times and bid estimates are fictional. Every scenario uses one hypothetical points pool. Results describe the assumptions in that scenario. Actual course availability, official rules and bidding decisions belong in Compass.

This independent START Global hackathon project has no affiliation with the University of St.Gallen, the Student Union (SHSG) or the existing Biddit service.
