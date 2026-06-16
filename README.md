# Homicides in Switzerland · 2009–2025

An interactive, single-page web app for exploring the Swiss Federal Statistical
Office (FSO) homicide statistics — table **T 19.02.04.01.01**, *Police Crime
Statistics (PCS)*.

![Offences view](https://img.shields.io/badge/dataset-FSO%20PCS-e1141e)

## What it shows

The source workbook has three sheets, each available as a tab in the app:

| Dataset | Question it answers | Breakdowns |
| --- | --- | --- |
| **Offences** | How many homicides, how many solved? | Instrument (with firearm detail), cases / solved / domestic sphere |
| **Accused persons** | Who is charged? | Age · Sex · Nationality, per instrument |
| **Victims** | Who is harmed? | Age · Sex · Nationality, per instrument |

Every dataset can be filtered by **crime status** — *Total (incl. attempted)*,
*Completed*, or *Attempted*.

### Interactions

- **Dataset tabs** — switch between Offences, Accused persons and Victims.
- **Crime status / Measure / Grouping** toggles in the sidebar.
- **Offence type** selector and **Break down by** (Age / Sex / Nationality)
  for the accused & victims datasets.
- **Legend toggles** — click a series in the trend chart to show/hide it.
- **Year stepper** — move through 2009–2025 to re-rank the breakdown bars.
- **Hover** any line or bar for exact figures.

## Running it

It's a static site with no build step and no runtime dependencies.

```bash
# any static server works, e.g.
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also just open `index.html` directly in a browser — the data is
embedded in `assets/data.js`, so it works from `file://`.

## Project layout

```
index.html         markup & layout
assets/styles.css  Swiss-minimalist styling (no framework)
assets/app.js      state, controls and hand-rolled SVG charts (no chart lib)
assets/data.js     the FSO table, parsed to JSON (window.CRIME_DATA)
```

The charts are drawn as inline SVG in vanilla JS, so the page has **zero
third-party JavaScript** (only a web font is loaded from Google Fonts).

## Notes on the data

- `X` marks values withheld for data protection (a total between 1 and 3).
- The sum of *completed* and *attempted* may exceed the *total*: a person
  accused of both is counted only once in the total.

**Source:** FSO – Police Crime Statistics (PCS), table T 19.02.04.01.01. © FSO 2026.
