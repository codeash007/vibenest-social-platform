const express = require('express');
const path = require('path');
const db = require('./src/db');
const {
  createSession,
  hashPassword,
  optionalAuth,
  publicUser,
  requireAuth,
  verifyPassword,
} = require('./src/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/healthz', (req, res) => {
  res.status(200).json({ ok: true, service: 'codealpha-social' });
});

function notify(userId, actorId, type, message, postId = null) {
  if (userId === actorId) return;
  db.prepare(
    'INSERT INTO notifications (user_id, actor_id, type, message, post_id) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, actorId, type, message, postId);
}

// ---------- Seed demo users and posts ----------
function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count > 0) return;

  const demoUsers = [
    ['Mohamed', 'mohamed', 'mohamed@demo.com', 'Full Stack Developer | Building cool web apps 🚀', '😎'],
    ['Priya Sharma', 'priya', 'priya@demo.com', 'UI Designer | Coffee lover ☕', '🌸'],
    ['Arun Kumar', 'arun', 'arun@demo.com', 'JavaScript enthusiast | Open source contributor', '🔥'],
    ['Sneha Patel', 'sneha', 'sneha@demo.com', 'Photographer 📸 | Travel stories', '✨'],
  ];

  const insertUser = db.prepare(
    'INSERT INTO users (name, username, email, password_hash, bio, avatar) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const ids = demoUsers.map(([name, username, email, bio, avatar]) =>
    Number(insertUser.run(name, username, email, hashPassword('demo123'), bio, avatar).lastInsertRowid)
  );

  const demoPosts = [
    [ids[0], 'Task 1 e-commerce store completed and saved to GitHub! 💪 Now building Task 2 — a social media platform. #CodeAlpha #FullStack'],
    [ids[1], 'Good design is not just how it looks, it is how it works. Working on a fresh mobile UI today 🎨'],
    [ids[2], 'JavaScript tip: learn array methods like map, filter and reduce. They will change how you write code forever ⚡'],
    [ids[3], 'Golden hour in the mountains today. Some views need no filter 📸🏔️'],
    [ids[0], 'HTML + CSS + JavaScript + Express + SQLite. Small stack, big dreams. Mass start! 🔥'],
  ];

  const insertPost = db.prepare('INSERT INTO posts (user_id, content) VALUES (?, ?)');
  const postIds = demoPosts.map(([userId, content]) => Number(insertPost.run(userId, content).lastInsertRowid));

  const insertComment = db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)');
  insertComment.run(postIds[0], ids[1], 'Super work! All the best for Task 2 👏');
  insertComment.run(postIds[0], ids[2], 'Mass! Keep going bro 🔥');
  insertComment.run(postIds[2], ids[0], 'Very useful tip, thanks!');

  const insertLike = db.prepare('INSERT OR IGNORE INTO likes (post_id, user_id) VALUES (?, ?)');
  insertLike.run(postIds[0], ids[1]);
  insertLike.run(postIds[0], ids[2]);
  insertLike.run(postIds[0], ids[3]);
  insertLike.run(postIds[4], ids[1]);
  insertLike.run(postIds[4], ids[2]);

  const insertFollow = db.prepare('INSERT OR IGNORE INTO followers (follower_id, following_id) VALUES (?, ?)');
  insertFollow.run(ids[1], ids[0]);
  insertFollow.run(ids[2], ids[0]);
  insertFollow.run(ids[3], ids[0]);
  insertFollow.run(ids[0], ids[1]);
  insertFollow.run(ids[0], ids[2]);
}
seedDemoData();

function seedStories() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM stories').get().count;
  if (count > 0) return;
  const users = db.prepare('SELECT id, username FROM users ORDER BY id').all();
  const storyTexts = {
    mohamed: ['Task 2 mass mode ON 🔥', '😎'],
    priya: ['New UI day 🎨', '🌸'],
    arun: ['Code. Coffee. Repeat.', '🔥'],
    sneha: ['Golden hour 📸', '✨'],
  };
  const insert = db.prepare('INSERT INTO stories (user_id, text, emoji) VALUES (?, ?, ?)');
  for (const user of users) {
    const story = storyTexts[user.username];
    if (story) insert.run(user.id, story[0], story[1]);
  }
}
seedStories();

function seedMassData() {
  db.prepare("UPDATE users SET verified = 1 WHERE username = 'mohamed'").run();
  const users = db.prepare('SELECT id, username FROM users ORDER BY id').all();
  const byName = Object.fromEntries(users.map((u) => [u.username, u.id]));
  if (!byName.mohamed) return;

  if (db.prepare('SELECT COUNT(*) AS count FROM messages').get().count === 0 && byName.priya) {
    const insertMsg = db.prepare('INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)');
    insertMsg.run(byName.priya, byName.mohamed, 'Hi Mohamed! Task 2 project mass ah vandhurukku 🔥');
    insertMsg.run(byName.mohamed, byName.priya, 'Thanks Priya! Innum advance features add panniten 🚀');
    if (byName.arun) insertMsg.run(byName.arun, byName.mohamed, 'Bro, stories + notifications super!');
  }

  if (db.prepare('SELECT COUNT(*) AS count FROM polls').get().count === 0) {
    const post = db.prepare(
      'INSERT INTO posts (user_id, content, mood) VALUES (?, ?, ?)'
    ).run(byName.mohamed, 'Mass poll time! 🔥 Enna feature unga favourite? Vote pannunga! #CodeAlpha #Poll', '🔥 Mass');
    const postId = Number(post.lastInsertRowid);
    const poll = db.prepare('INSERT INTO polls (post_id, question) VALUES (?, ?)').run(postId, 'Favourite feature enna?');
    const pollId = Number(poll.lastInsertRowid);
    const insertOption = db.prepare('INSERT INTO poll_options (poll_id, text) VALUES (?, ?)');
    const options = ['Stories 📸', 'Chat 💬', 'Dark Mode 🌙', 'Notifications 🔔'].map(
      (text) => Number(insertOption.run(pollId, text).lastInsertRowid)
    );
    const insertVote = db.prepare('INSERT OR IGNORE INTO poll_votes (poll_id, option_id, user_id) VALUES (?, ?, ?)');
    if (byName.priya) insertVote.run(pollId, options[0], byName.priya);
    if (byName.arun) insertVote.run(pollId, options[1], byName.arun);
    if (byName.sneha) insertVote.run(pollId, options[0], byName.sneha);
  }

  if (db.prepare('SELECT COUNT(*) AS count FROM reactions').get().count === 0) {
    const firstPost = db.prepare('SELECT id FROM posts ORDER BY id LIMIT 1').get();
    if (firstPost) {
      const insertReaction = db.prepare('INSERT OR IGNORE INTO reactions (post_id, user_id, reaction) VALUES (?, ?, ?)');
      if (byName.priya) insertReaction.run(firstPost.id, byName.priya, '🔥');
      if (byName.arun) insertReaction.run(firstPost.id, byName.arun, '❤️');
      if (byName.sneha) insertReaction.run(firstPost.id, byName.sneha, '🔥');
    }
  }
}
seedMassData();

// ---------- Auth APIs ----------
app.post('/api/auth/register', (req, res) => {
  const { name, username, email, password, bio } = req.body || {};
  if (!name || !username || !email || !password) {
    return res.status(400).json({ error: 'Name, username, email and password are required.' });
  }
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

  const cleanUsername = username.toLowerCase().trim().replace(/\s+/g, '');
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
    .get(email.toLowerCase().trim(), cleanUsername);
  if (existing) return res.status(409).json({ error: 'Email or username already taken.' });

  const result = db
    .prepare('INSERT INTO users (name, username, email, password_hash, bio) VALUES (?, ?, ?, ?, ?)')
    .run(name.trim(), cleanUsername, email.toLowerCase().trim(), hashPassword(password), (bio || '').trim());

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid));
  const user = publicUser(row);
  res.status(201).json({ user, token: createSession(user.id) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = publicUser(row);
  res.json({ user, token: createSession(user.id) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ---------- Profile APIs ----------
function profileData(userId, currentUserId) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  const followers = db.prepare('SELECT COUNT(*) AS count FROM followers WHERE following_id = ?').get(userId).count;
  const following = db.prepare('SELECT COUNT(*) AS count FROM followers WHERE follower_id = ?').get(userId).count;
  const postCount = db.prepare('SELECT COUNT(*) AS count FROM posts WHERE user_id = ?').get(userId).count;
  const isFollowing = currentUserId
    ? Boolean(db.prepare('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?').get(currentUserId, userId))
    : false;
  return { ...publicUser(row), followers, following, postCount, isFollowing };
}

app.get('/api/users', optionalAuth, (req, res) => {
  const search = `%${(req.query.search || '').trim()}%`;
  const rows = db
    .prepare('SELECT id FROM users WHERE name LIKE ? OR username LIKE ? ORDER BY id')
    .all(search, search);
  const users = rows
    .map((row) => profileData(row.id, req.user ? req.user.id : null))
    .filter((user) => !req.user || user.id !== req.user.id);
  res.json({ users });
});

app.get('/api/users/:id', optionalAuth, (req, res) => {
  const profile = profileData(Number(req.params.id), req.user ? req.user.id : null);
  if (!profile) return res.status(404).json({ error: 'User not found.' });
  res.json({ profile });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const { name, bio, avatar } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ error: 'Name is required.' });
  db.prepare('UPDATE users SET name = ?, bio = ?, avatar = ? WHERE id = ?').run(
    name.trim(),
    (bio || '').trim(),
    (avatar || '😎').trim(),
    req.user.id
  );
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(row) });
});

app.post('/api/users/:id/follow', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself.' });
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const existing = db
    .prepare('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?')
    .get(req.user.id, targetId);

  if (existing) {
    db.prepare('DELETE FROM followers WHERE follower_id = ? AND following_id = ?').run(req.user.id, targetId);
    return res.json({ following: false });
  }
  db.prepare('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)').run(req.user.id, targetId);
  notify(targetId, req.user.id, 'follow', `${req.user.name} started following you`);
  res.json({ following: true });
});

// ---------- Post APIs ----------
function postData(post, currentUserId) {
  const author = db.prepare('SELECT * FROM users WHERE id = ?').get(post.user_id);
  const likes = db.prepare('SELECT COUNT(*) AS count FROM likes WHERE post_id = ?').get(post.id).count;
  const liked = currentUserId
    ? Boolean(db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, currentUserId))
    : false;
  const comments = db
    .prepare(
      `SELECT comments.id, comments.content, comments.created_at,
              users.name, users.username, users.avatar
       FROM comments JOIN users ON users.id = comments.user_id
       WHERE comments.post_id = ? ORDER BY comments.id`
    )
    .all(post.id);
  const bookmarked = currentUserId
    ? Boolean(db.prepare('SELECT 1 FROM bookmarks WHERE post_id = ? AND user_id = ?').get(post.id, currentUserId))
    : false;
  const reactionRows = db
    .prepare('SELECT reaction, COUNT(*) AS count FROM reactions WHERE post_id = ? GROUP BY reaction')
    .all(post.id);
  const reactions = Object.fromEntries(reactionRows.map((row) => [row.reaction, row.count]));
  const myReactionRow = currentUserId
    ? db.prepare('SELECT reaction FROM reactions WHERE post_id = ? AND user_id = ?').get(post.id, currentUserId)
    : null;
  let poll = null;
  const pollRow = db.prepare('SELECT * FROM polls WHERE post_id = ?').get(post.id);
  if (pollRow) {
    const options = db.prepare('SELECT * FROM poll_options WHERE poll_id = ? ORDER BY id').all(pollRow.id).map((option) => ({
      id: option.id,
      text: option.text,
      votes: db.prepare('SELECT COUNT(*) AS count FROM poll_votes WHERE option_id = ?').get(option.id).count,
    }));
    const myVote = currentUserId
      ? db.prepare('SELECT option_id FROM poll_votes WHERE poll_id = ? AND user_id = ?').get(pollRow.id, currentUserId)
      : null;
    poll = {
      id: pollRow.id,
      question: pollRow.question,
      options,
      totalVotes: options.reduce((sum, option) => sum + option.votes, 0),
      myVote: myVote ? myVote.option_id : null,
    };
  }
  return {
    id: post.id,
    content: post.content,
    image_url: post.image_url || '',
    mood: post.mood || '',
    created_at: post.created_at,
    author: publicUser(author),
    likes,
    liked,
    bookmarked,
    reactions,
    myReaction: myReactionRow ? myReactionRow.reaction : null,
    poll,
    comments,
  };
}

app.get('/api/posts', optionalAuth, (req, res) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  const search = `%${(req.query.search || '').trim()}%`;
  const posts = userId
    ? db.prepare('SELECT * FROM posts WHERE user_id = ? AND content LIKE ? ORDER BY id DESC').all(userId, search)
    : db.prepare('SELECT * FROM posts WHERE content LIKE ? ORDER BY id DESC').all(search);
  res.json({ posts: posts.map((post) => postData(post, req.user ? req.user.id : null)) });
});

app.get('/api/bookmarks', requireAuth, (req, res) => {
  const posts = db
    .prepare(
      `SELECT posts.* FROM bookmarks JOIN posts ON posts.id = bookmarks.post_id
       WHERE bookmarks.user_id = ? ORDER BY posts.id DESC`
    )
    .all(req.user.id);
  res.json({ posts: posts.map((post) => postData(post, req.user.id)) });
});

app.get('/api/trending', (req, res) => {
  const rows = db.prepare('SELECT content FROM posts').all();
  const counts = {};
  for (const row of rows) {
    for (const tag of row.content.match(/#[A-Za-z0-9_]+/g) || []) {
      counts[tag] = (counts[tag] || 0) + 1;
    }
  }
  const trending = Object.entries(counts)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  res.json({ trending });
});

// ---------- Stories APIs ----------
app.get('/api/stories', (req, res) => {
  const stories = db
    .prepare(
      `SELECT stories.id, stories.text, stories.emoji, stories.created_at,
              users.name, users.username, users.avatar
       FROM stories JOIN users ON users.id = stories.user_id
       WHERE stories.created_at >= datetime('now', '-1 day')
       ORDER BY stories.id DESC`
    )
    .all();
  res.json({ stories });
});

app.post('/api/stories', requireAuth, (req, res) => {
  const { text, emoji } = req.body || {};
  if (!text || !text.trim()) return res.status(400).json({ error: 'Story text is required.' });
  const result = db
    .prepare('INSERT INTO stories (user_id, text, emoji) VALUES (?, ?, ?)')
    .run(req.user.id, text.trim().slice(0, 80), (emoji || '✨').trim());
  res.status(201).json({ story: { id: Number(result.lastInsertRowid), text: text.trim() } });
});

// ---------- Notification APIs ----------
app.get('/api/notifications', requireAuth, (req, res) => {
  const notifications = db
    .prepare(
      `SELECT notifications.id, notifications.type, notifications.message,
              notifications.post_id, notifications.is_read, notifications.created_at,
              users.name AS actor_name, users.avatar AS actor_avatar
       FROM notifications JOIN users ON users.id = notifications.actor_id
       WHERE notifications.user_id = ? ORDER BY notifications.id DESC LIMIT 30`
    )
    .all(req.user.id);
  const unread = notifications.filter((item) => !item.is_read).length;
  res.json({ notifications, unread });
});

app.post('/api/notifications/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ message: 'Notifications marked as read.' });
});

app.post('/api/posts', requireAuth, (req, res) => {
  const { content, imageUrl, mood, pollQuestion, pollOptions } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Post content is required.' });
  if (content.trim().length > 500) return res.status(400).json({ error: 'Post must be 500 characters or less.' });
  if (imageUrl && !/^https?:\/\//.test(imageUrl.trim())) {
    return res.status(400).json({ error: 'Image URL must start with http:// or https://' });
  }

  const result = db
    .prepare('INSERT INTO posts (user_id, content, image_url, mood) VALUES (?, ?, ?, ?)')
    .run(req.user.id, content.trim(), (imageUrl || '').trim(), (mood || '').trim());
  const postId = Number(result.lastInsertRowid);
  if (pollQuestion && Array.isArray(pollOptions)) {
    const cleanOptions = pollOptions.map((option) => String(option).trim()).filter(Boolean).slice(0, 4);
    if (cleanOptions.length >= 2) {
      const poll = db.prepare('INSERT INTO polls (post_id, question) VALUES (?, ?)').run(postId, pollQuestion.trim());
      const insertOption = db.prepare('INSERT INTO poll_options (poll_id, text) VALUES (?, ?)');
      for (const option of cleanOptions) insertOption.run(Number(poll.lastInsertRowid), option);
    }
  }
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
  res.status(201).json({ post: postData(post, req.user.id) });
});

app.put('/api/posts/:id', requireAuth, (req, res) => {
  const { content } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Post content is required.' });
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can edit only your own posts.' });
  db.prepare('UPDATE posts SET content = ? WHERE id = ?').run(content.trim(), post.id);
  const updated = db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  res.json({ post: postData(updated, req.user.id) });
});

app.post('/api/posts/:id/bookmark', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const existing = db.prepare('SELECT 1 FROM bookmarks WHERE post_id = ? AND user_id = ?').get(post.id, req.user.id);
  if (existing) {
    db.prepare('DELETE FROM bookmarks WHERE post_id = ? AND user_id = ?').run(post.id, req.user.id);
  } else {
    db.prepare('INSERT INTO bookmarks (post_id, user_id) VALUES (?, ?)').run(post.id, req.user.id);
  }
  res.json({ bookmarked: !existing });
});

app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can delete only your own posts.' });

  db.prepare('DELETE FROM comments WHERE post_id = ?').run(post.id);
  db.prepare('DELETE FROM likes WHERE post_id = ?').run(post.id);
  db.prepare('DELETE FROM bookmarks WHERE post_id = ?').run(post.id);
  db.prepare('DELETE FROM reactions WHERE post_id = ?').run(post.id);
  const pollRow = db.prepare('SELECT id FROM polls WHERE post_id = ?').get(post.id);
  if (pollRow) {
    db.prepare('DELETE FROM poll_votes WHERE poll_id = ?').run(pollRow.id);
    db.prepare('DELETE FROM poll_options WHERE poll_id = ?').run(pollRow.id);
    db.prepare('DELETE FROM polls WHERE id = ?').run(pollRow.id);
  }
  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  res.json({ message: 'Post deleted.' });
});

app.post('/api/posts/:id/like', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const existing = db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.user.id);
  if (existing) {
    db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(post.id, req.user.id);
  } else {
    db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)').run(post.id, req.user.id);
    notify(post.user_id, req.user.id, 'like', `${req.user.name} liked your post`, post.id);
  }
  const likes = db.prepare('SELECT COUNT(*) AS count FROM likes WHERE post_id = ?').get(post.id).count;
  res.json({ liked: !existing, likes });
});

app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
  const { content } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Comment is required.' });

  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)').run(
    post.id,
    req.user.id,
    content.trim()
  );
  notify(post.user_id, req.user.id, 'comment', `${req.user.name} commented on your post`, post.id);
  res.status(201).json({ post: postData(post, req.user.id) });
});

// ---------- Reactions, polls, chat, analytics ----------
app.post('/api/posts/:id/react', requireAuth, (req, res) => {
  const { reaction } = req.body || {};
  if (!['🔥', '❤️', '😂', '🚀'].includes(reaction)) {
    return res.status(400).json({ error: 'Invalid reaction.' });
  }
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const existing = db.prepare('SELECT reaction FROM reactions WHERE post_id = ? AND user_id = ?').get(post.id, req.user.id);
  if (existing && existing.reaction === reaction) {
    db.prepare('DELETE FROM reactions WHERE post_id = ? AND user_id = ?').run(post.id, req.user.id);
  } else {
    db.prepare(
      'INSERT INTO reactions (post_id, user_id, reaction) VALUES (?, ?, ?) ON CONFLICT(post_id, user_id) DO UPDATE SET reaction = excluded.reaction'
    ).run(post.id, req.user.id, reaction);
    notify(post.user_id, req.user.id, 'reaction', `${req.user.name} reacted ${reaction} to your post`, post.id);
  }
  res.json({ post: postData(post, req.user.id) });
});

app.post('/api/polls/:id/vote', requireAuth, (req, res) => {
  const { optionId } = req.body || {};
  const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(req.params.id);
  if (!poll) return res.status(404).json({ error: 'Poll not found.' });
  const option = db.prepare('SELECT * FROM poll_options WHERE id = ? AND poll_id = ?').get(optionId, poll.id);
  if (!option) return res.status(400).json({ error: 'Invalid poll option.' });
  db.prepare(
    'INSERT INTO poll_votes (poll_id, option_id, user_id) VALUES (?, ?, ?) ON CONFLICT(poll_id, user_id) DO UPDATE SET option_id = excluded.option_id'
  ).run(poll.id, option.id, req.user.id);
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(poll.post_id);
  res.json({ post: postData(post, req.user.id) });
});

app.get('/api/conversations', requireAuth, (req, res) => {
  const users = db.prepare('SELECT * FROM users WHERE id != ? ORDER BY id').all(req.user.id);
  const conversations = users.map((row) => {
    const last = db
      .prepare(
        `SELECT * FROM messages
         WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
         ORDER BY id DESC LIMIT 1`
      )
      .get(req.user.id, row.id, row.id, req.user.id);
    const unread = db
      .prepare('SELECT COUNT(*) AS count FROM messages WHERE sender_id = ? AND receiver_id = ? AND is_read = 0')
      .get(row.id, req.user.id).count;
    return { user: publicUser(row), lastMessage: last ? last.content : '', unread };
  });
  res.json({ conversations });
});

app.get('/api/messages/:userId', requireAuth, (req, res) => {
  const otherId = Number(req.params.userId);
  const other = db.prepare('SELECT * FROM users WHERE id = ?').get(otherId);
  if (!other) return res.status(404).json({ error: 'User not found.' });
  const messages = db
    .prepare(
      `SELECT * FROM messages
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY id`
    )
    .all(req.user.id, otherId, otherId, req.user.id);
  db.prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ?').run(otherId, req.user.id);
  res.json({ user: publicUser(other), messages });
});

app.post('/api/messages/:userId', requireAuth, (req, res) => {
  const { content } = req.body || {};
  if (!content || !content.trim()) return res.status(400).json({ error: 'Message is required.' });
  const otherId = Number(req.params.userId);
  const other = db.prepare('SELECT * FROM users WHERE id = ?').get(otherId);
  if (!other) return res.status(404).json({ error: 'User not found.' });
  const result = db
    .prepare('INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)')
    .run(req.user.id, otherId, content.trim());
  notify(otherId, req.user.id, 'message', `${req.user.name} sent you a message`);
  res.status(201).json({ message: { id: Number(result.lastInsertRowid), content: content.trim() } });
});

app.get('/api/analytics/me', requireAuth, (req, res) => {
  const myPosts = db.prepare('SELECT id FROM posts WHERE user_id = ?').all(req.user.id).map((row) => row.id);
  const placeholders = myPosts.length ? myPosts.map(() => '?').join(',') : 'NULL';
  const likesReceived = myPosts.length
    ? db.prepare(`SELECT COUNT(*) AS count FROM likes WHERE post_id IN (${placeholders})`).get(...myPosts).count
    : 0;
  const reactionsReceived = myPosts.length
    ? db.prepare(`SELECT COUNT(*) AS count FROM reactions WHERE post_id IN (${placeholders})`).get(...myPosts).count
    : 0;
  const commentsReceived = myPosts.length
    ? db.prepare(`SELECT COUNT(*) AS count FROM comments WHERE post_id IN (${placeholders})`).get(...myPosts).count
    : 0;
  const followers = db.prepare('SELECT COUNT(*) AS count FROM followers WHERE following_id = ?').get(req.user.id).count;
  res.json({
    analytics: {
      posts: myPosts.length,
      likesReceived,
      reactionsReceived,
      commentsReceived,
      followers,
      totalEngagement: likesReceived + reactionsReceived + commentsReceived,
    },
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('Unhandled request error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Social Media Platform running at http://localhost:${PORT}`);
});
