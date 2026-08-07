# TACA · Legislative Profiles · 89th Texas Legislature

A single-page, self-contained profile browser for members of the 89th Texas
Legislature. Everything — markup, styles, data, and behavior — lives in
`index.html`; there are no build steps, dependencies, or external requests
apart from the Google Fonts stylesheet.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | The entire site |
| `vercel.json` | Static hosting config (clean URLs, legacy path redirect, cache headers) |

## Local preview

Open `index.html` directly in a browser, or serve it:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## Deployment

Hosted on Vercel as a static site with no build step. Vercel serves the repo
root directly, so `index.html` is the root route. Pushes to `main` deploy to
production; pushes to any other branch get a preview URL.

`/taca_profiles.html` (the file's previous name) permanently redirects to `/`.

## Editing

Edit `index.html` and push. There is no bundler or template layer, so what is
in the file is what ships.
