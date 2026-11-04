# Seed data (development dataset only)

Re-run from `apps/studio`; fixed ids make it replace the same three documents:

    npx sanity dataset import seed/blog-sample.ndjson --dataset development --replace --allow-failing-assets

Placeholder images (Wikimedia Commons). Replace before anything real is published:

- Cover: "Tongue Scraper.JPG", public domain.
- Body image: "Woman on a yoga mat next to a window doing lower back exercises - 50401795697.jpg", Nenad Stojkovic, CC BY 2.0 (attribution required if used publicly).
- Author: "Madri - Raja Ravi Varma Print.jpg", public domain painting used as a stand-in avatar.
