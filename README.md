# Biddit

Rehearse an HSG course-bidding round before entering your bids in Compass. Rank the courses you care about, set a points budget and move the demand slider to see which courses still fit. The stress test explains timetable clashes and budget pressure.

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
