# Biddit Pro × AI in Management

[Open the live planner](https://biddit-hsg-lab.vercel.app/)

Biddit Pro helps HSG students choose Assessment course groups. Pick a semester, look up a course, check the dates and enter your own point estimate. Each conflict shows the affected course and date. When a parallel group fits the budget and preserves the other courses, you can switch to it in one click. The interface is available in German and English.

## Course data

The snapshot covers the two 2026/27 semesters in the public HSG catalogue under **Courses in English → Assessment**, checked on 8 December 2026. Autumn includes 175 listings across 50 course titles and components. Spring includes 179 across 49. The snapshot contains 3,262 individual meeting entries.

Each group links to the original HSG entry and includes its course number, published ECTS where available, and dates in St.Gallen local time. Parallel groups are bundled in the catalogue and individually selectable. HSG may update its timetable after the snapshot. [HSG course catalogue](https://courses.unisg.ch/event/event-hierarchy) · [Assessment curriculum](https://www.unisg.ch/en/studying/programmes/bachelor/assessment-year-in-economics-law-and-international-affairs/curriculum/)

## Planning model

The example bids and initial point balances are practice values. Set the budgets to the balances in Compass. The planner checks courses in priority order against the relevant practice budget, actual meeting dates, and other groups of the same component. Credits are counted once per module. A weekly custom meeting can conflict with a dated HSG class on that weekday. Increased bids round up to whole points. This model checks the selected course groups. Real seat allocation, linked components, bidding eligibility and degree requirements are handled in Compass.

Semester plans are stored in the current browser. Personalised drafts from the previous release remain accessible in the semester selector as **Previous draft**. The site has no account, dependency installation or build step.

## Run and test

From this directory, run a static file server and open the local URL.

```sh
python3 -m http.server 8000
```

Run the tests with Node.js 20 or later.

```sh
node --test
```

Vercel deploys the GitHub main branch. The AIM wordmark is sourced from the [AI in Management Club](https://www.aim-club.ch/). Biddit Pro is an independent hackathon project. The SHSG Biddit service is linked from the [university’s course-choice page](https://www.unisg.ch/en/studying/studying-at-hsg/course-choice-and-exams/).
