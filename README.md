# Folio

Folio is a screenshot review tool for web agencies. Capture a public website or upload a screenshot, pin feedback, and send your client a review link. Clients can comment, request revisions, and approve a change with a price and a schedule impact.

## Run locally

You need Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open the address printed by Wrangler, usually `http://localhost:8787`. Click **New review** to try the shared workflow. Wrangler stores reviews and screenshots in a local R2 emulator under `.wrangler/`.

The sample project on the home page is a browser-local walkthrough. For a shared review, create a new project and open its client link in a second browser window.

## Deploy your own instance

1. Enable R2 on your Cloudflare account and create a private bucket.
2. Set `bucket_name` in [wrangler.jsonc](wrangler.jsonc) to your bucket name. Keep the binding named `BUCKET`.
3. Sign in with `npx wrangler login`, then run `npm run deploy`.

The Worker serves both the web interface and the review API. Keep the R2 bucket private and serve the frontend and API on the same origin. You can use a Workers URL or attach a domain you manage.

## Review links and screenshots

- The agency and client get different links. The agency link can create change requests, replace the client link, and delete the review. The client link allows commenting and decisions. Anyone carrying a link gets its permissions.
- Review access expires after 30 days. The agency can delete the review sooner. To define a storage retention schedule for your deployment, configure lifecycle rules for the R2 bucket.
- The **Capture** button sends the public page URL to [Thum.io](https://www.thum.io/), which may cache the URL and image. Local screenshot upload works without this capture service.

## Project layout

| Path | Purpose |
| --- | --- |
| `public/static/` | Browser UI, demo and assets |
| `worker.mjs` | HTTP API, review permissions and private R2 storage |
| `build.mjs` | Packages the frontend and API into a Worker module |
| `wrangler.jsonc` | Local development and deployment configuration |

## License

Folio is available under the [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for bundled assets and their licenses.
