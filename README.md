# news dot kerala: stories

This branch holds only story data. The site (on `main`, served by Netlify) reads
`data/latest.json` and `data/archive/YYYY-MM.json` from here through
raw.githubusercontent.com, so adding stories never triggers a Netlify deploy.

See README.md on `main` for the story format.
