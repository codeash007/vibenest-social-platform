# Architecture and Design

## Runtime

This is a small full-stack Node.js application. `server.js` owns the Express HTTP server, REST API routes, session handling and SQLite schema/seed initialization. `public/` contains the browser client (`index.html`, `styles.css`, `app.js`) and is served by Express. The application listens on `process.env.PORT || 3000`.

The deployment uses a production Node 22 container with `npm ci` and `npm start`. A public `/healthz` endpoint returns a lightweight 200 response for platform readiness checks. `public/manus-routes.json` declares the root application route for managed preview tooling.

## Design

The imported project already has a confirmed **Midnight Social** direction: a dark-first social experience with electric cyan accents, compact cards and a high-energy creator-community feel.

- **Design movement:** dark-mode creator dashboard with luminous cyber-social accents.
- **Core principles:** dense but readable information, fast interaction feedback, strong content hierarchy and responsive utility.
- **Color philosophy:** deep slate surfaces keep attention on user content while cyan highlights signal action, recency and connection.
- **Layout paradigm:** a responsive app shell with persistent navigation, feed-first content and utility sidebars rather than a centered marketing grid.
- **Signature elements:** cyan gradient brand mark, compact social cards and status rings/badges for stories and notifications.
- **Interaction philosophy:** direct manipulation, optimistic-feeling controls and visible state changes for likes, reactions, follows and votes.
- **Animation:** use the existing subtle hover, gradient and celebration motion; avoid animation that blocks reading or posting.
- **Typography:** Inter-based hierarchy from the imported styles, with bold compact labels and comfortable body copy.
- **Brand essence:** a fast, expressive space for communities to post, react and stay connected. Personality: energetic, social, immediate.
- **Brand voice:** concise and action-oriented. Example lines: “Share what’s moving you.” and “Find your people.”
- **Wordmark:** the existing CodeAlpha Social wordmark treatment with a compact cyan social mark.
- **Signature brand color:** electric cyan `#22D3EE`.
