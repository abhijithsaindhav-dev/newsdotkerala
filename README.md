# news dot kerala

Static Malayalam news site. Netlify serves this folder as-is (no build step).

## Adding stories

Stories live on the **`stories` branch**, not here. The site reads
`https://raw.githubusercontent.com/abhijithsaindhav-dev/newsdotkerala/stories/data/latest.json`
(and `data/archive/...`), so pushing stories never triggers a Netlify deploy or uses
Netlify credits. GitHub caches the file for up to 5 minutes. The `data/` folder on `main`
is only a fallback copy used if GitHub can't be reached.

`data/latest.json` is one JSON array, newest first.

```json
{
  "id": "20261209-01",
  "date": "2026-12-09",
  "cat": "kerala",
  "place": "തിരുവനന്തപുരം",
  "title": "Headline",
  "dek": "One-line summary under the headline",
  "body": ["Paragraph 1", "Paragraph 2"],
  "img": { "f": "0/0d/File_name.jpg", "by": "Photographer", "lic": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:File_name.jpg" },
  "lead": true,
  "mostRead": true
}
```

- `id`: `YYYYMMDD-NN`. On a given day, `01` is the top story.
- `cat`: one of `kerala`, `national`, `gulf`, `world`, `business`, `cinema`, `sports`.
- `img.f`: a Wikimedia Commons file path (the part after `/commons/thumb/` in a thumbnail URL). The site loads 500 px and 960 px versions straight from Wikimedia. Use `img.url` with a direct image link instead when the original is smaller than 960 px.
- `lead`: optional, puts the story at the top of the home page. Keep it on one story only.
- `mostRead`: optional, lists the story under "ഏറ്റവും വായിച്ചത്".

## Keeping it fast

Keep about the last 7 days (around 200 stories) in `latest.json`. Move older stories into `data/archive/YYYY-MM.json` (same format, one file per month). Story links keep working: the site looks up the month from the story id.

## Search engines
`netlify/edge-functions/seo.js` turns the stories JSON into real pages at request time, so Google can index every story without a redeploy:
- `/news/<id>`: the story as HTML, with title, description, canonical link, Open Graph tags and NewsArticle structured data
- `/section/<desk>` and `/`: crawlable headline lists
- `/sitemap.xml`, `/news-sitemap.xml` (Google News, last 2 days), `/feed.xml` (RSS)
Old `#story-<id>` links are moved to `/news/<id>` by the page script. `newsdotkerala.netlify.app` redirects to `newsdotkerala.online`.
