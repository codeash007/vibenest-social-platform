# VibeNest

**Connect. Create. Belong.**

VibeNest is a polished full-stack social platform for sharing posts, discovering people, keeping up with stories and building direct conversations. It keeps the original project’s rich interaction set while giving the product a distinct brand and a cleaner backend foundation.

## Live demo

[Open VibeNest on Render](https://vibenest-social-platform.onrender.com)

![VibeNest dashboard](docs/vibenest-dashboard.png)

## What is included

VibeNest includes account registration and login, profiles, post creation and editing, likes, comments, follows, stories, notifications, search, trending hashtags, bookmarks, dark mode, direct messages, emoji reactions, polls and a lightweight engagement analytics dashboard. Demo users and content are seeded automatically on the first run so the interface is ready to explore immediately.

## Stack

- **Frontend:** semantic HTML, responsive CSS and browser JavaScript
- **Backend:** Node.js 22.5+, Express 4
- **Database:** SQLite through Node’s built-in `node:sqlite` API
- **Deployment:** production Node container with a `/healthz` readiness endpoint

## Backend structure

The API is intentionally small and maintainable:

```text
server.js          HTTP composition, API routes, middleware and error boundary
src/db.js          SQLite connection, schema migrations, pragmas and indexes
src/auth.js        password hashing, sessions and authentication middleware
public/            VibeNest frontend and route manifest
data/              runtime SQLite database (ignored from Git)
```

The database layer enables foreign keys, WAL mode, a busy timeout and targeted indexes for feed, comments, notifications, messages and stories. The server disables the Express signature header, caps JSON payloads at 32 KB, applies safe response headers, disables API caching and returns consistent JSON errors for unknown API routes.

## Run locally

Requirements: Node.js 22.5 or newer.

```bash
npm ci
npm start
```

Open `http://localhost:3000` in a browser. For development with automatic restarts:

```bash
npm run dev
```

Run the lightweight syntax checks with:

```bash
npm run check
```

## Demo account

```text
Email:    mohamed@demo.com
Password: demo123
```

You can also create a fresh account from the Login dialog.

## API surface

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Start a session |
| GET | `/api/auth/me` | Read the current user |
| GET | `/api/users` | Search and list people |
| GET | `/api/users/:id` | Read a profile |
| PUT | `/api/profile` | Update the current profile |
| POST | `/api/users/:id/follow` | Follow or unfollow a person |
| GET | `/api/posts` | Read the feed or search posts |
| POST | `/api/posts` | Create a post or poll |
| PUT | `/api/posts/:id` | Edit an owned post |
| DELETE | `/api/posts/:id` | Delete an owned post |
| POST | `/api/posts/:id/like` | Like or unlike a post |
| POST | `/api/posts/:id/comments` | Add a comment |
| POST | `/api/posts/:id/react` | Add or change a reaction |
| POST | `/api/polls/:id/vote` | Vote in a poll |
| GET/POST | `/api/stories` | Read or publish stories |
| GET/POST | `/api/messages/:userId` | Read or send direct messages |
| GET | `/api/analytics/me` | Read personal engagement metrics |
| GET | `/healthz` | Container readiness check |

Authenticated endpoints use a `Bearer` token returned by login or registration.

## Important deployment note

The current product uses SQLite to preserve the original application behavior. SQLite data is stored in `data/social.db`, which is intentionally ignored by Git. For a multi-instance production rollout or durable user-generated data, the next step would be moving the persistence layer to a managed relational database while keeping the API contract stable.

## License

MIT
