# Requirements

- Deploy the existing CodeAlpha Social Media Platform as a live full-stack web app.
- Preserve the existing Node.js + Express server and static HTML/CSS/JavaScript frontend.
- Preserve the existing social features: authentication, profiles, posts, comments, likes, follows, stories, notifications, search, bookmarks, chat, reactions, polls, analytics and dark mode.
- Run on Node.js 22.5+ because the app uses the built-in `node:sqlite` module.
- Keep the existing SQLite-backed behavior for this deployment; no feature rewrite or data migration was requested.
- Provide a production health endpoint and a route manifest needed by the managed preview/deployment runtime.
