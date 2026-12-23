let user = JSON.parse(localStorage.getItem('socialUser') || 'null');
let token = localStorage.getItem('socialToken');
let authMode = 'login';

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2600);
}

function authHeaders() {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function updateSidebar(profile) {
  const current = profile || user;
  document.getElementById('authBtn').textContent = user ? `Hi, ${user.name.split(' ')[0]} (Logout)` : 'Login';
  document.getElementById('editProfileBtn').classList.toggle('hidden', !user);
  if (!current) return;
  document.getElementById('sidebarAvatar').textContent = current.avatar || '😎';
  document.getElementById('sidebarName').textContent = current.name;
  document.getElementById('sidebarUsername').textContent = `@${current.username}`;
  document.getElementById('sidebarBio').textContent = current.bio || '';
  document.getElementById('statPosts').textContent = current.postCount ?? 0;
  document.getElementById('statFollowers').textContent = current.followers ?? 0;
  document.getElementById('statFollowing').textContent = current.following ?? 0;
}

async function refreshMyProfile() {
  if (!user) {
    updateSidebar(null);
    return;
  }
  const response = await fetch(`/api/users/${user.id}`, { headers: authHeaders() });
  const data = await response.json();
  if (response.ok) updateSidebar(data.profile);
}

function postHtml(post) {
  const isMine = user && user.id === post.author.id;
  return `
    <article class="post-card">
      <div class="post-head">
        <div class="avatar">${escapeHtml(post.author.avatar)}</div>
        <div class="author" onclick="showProfile(${post.author.id})">
          <h3>${escapeHtml(post.author.name)} ${post.author.verified ? '<span class="verified">✓</span>' : ''}</h3>
          <p class="muted">@${escapeHtml(post.author.username)}</p>
        </div>
      </div>
      ${post.mood ? `<span class="mood-chip">${escapeHtml(post.mood)}</span>` : ''}
      <p class="post-content">${escapeHtml(post.content)}</p>
      ${post.image_url ? `<img class="post-image" src="${escapeHtml(post.image_url)}" alt="Post image" onerror="this.remove()" />` : ''}
      <div class="reactions-row">
        ${['🔥', '❤️', '😂', '🚀'].map((reaction) => `
          <button class="reaction-btn ${post.myReaction === reaction ? 'active' : ''}"
                  onclick="toggleReaction(${post.id}, '${reaction}')">
            ${reaction} ${post.reactions?.[reaction] || 0}
          </button>`).join('')}
      </div>
      ${post.poll ? `
        <div class="poll-box">
          <h4>📊 ${escapeHtml(post.poll.question)}</h4>
          ${post.poll.options.map((option) => {
            const pct = post.poll.totalVotes ? Math.round((option.votes / post.poll.totalVotes) * 100) : 0;
            return `
              <button class="poll-option ${post.poll.myVote === option.id ? 'voted' : ''}"
                      onclick="votePoll(${post.poll.id}, ${option.id})">
                <i class="poll-fill" style="width:${pct}%"></i>
                <span><b>${escapeHtml(option.text)}</b><b>${pct}% · ${option.votes}</b></span>
              </button>`;
          }).join('')}
          <p class="muted">${post.poll.totalVotes} votes</p>
        </div>` : ''}
      <div class="post-actions">
        <button class="action-btn ${post.liked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
          ${post.liked ? '❤️' : '🤍'} ${post.likes}
        </button>
        <button class="action-btn" onclick="document.getElementById('comment-${post.id}').focus()">
          💬 ${post.comments.length}
        </button>
        <button class="action-btn ${post.bookmarked ? 'bookmarked' : ''}" onclick="toggleBookmark(${post.id})">
          ${post.bookmarked ? '🔖 Saved' : '🔖 Save'}
        </button>
        ${isMine ? `<button class="action-btn" onclick="editPost(${post.id})">Edit</button>` : ''}
        ${isMine ? `<button class="action-btn delete-btn" onclick="deletePost(${post.id})">Delete</button>` : ''}
      </div>
      <div class="comments">
        ${post.comments.map((comment) => `
          <div class="comment">
            <div class="avatar">${escapeHtml(comment.avatar)}</div>
            <div>
              <strong>${escapeHtml(comment.name)}</strong>
              <p>${escapeHtml(comment.content)}</p>
            </div>
          </div>`).join('')}
        <form class="comment-form" onsubmit="addComment(event, ${post.id})">
          <input id="comment-${post.id}" type="text" placeholder="Write a comment..." />
          <button class="primary-btn" type="submit">Comment</button>
        </form>
      </div>
    </article>`;
}

async function loadFeed() {
  const search = document.getElementById('searchInput')?.value.trim() || '';
  const response = await fetch(`/api/posts?search=${encodeURIComponent(search)}`, { headers: authHeaders() });
  const data = await response.json();
  document.getElementById('postsList').innerHTML =
    data.posts.length ? data.posts.map(postHtml).join('') : '<p class="empty">No posts yet.</p>';
}

function hideAllViews() {
  for (const id of ['feedView', 'peopleView', 'profileView', 'savedView', 'notificationsView', 'chatView']) {
    document.getElementById(id).classList.add('hidden');
  }
}

function showFeed() {
  hideAllViews();
  document.getElementById('feedView').classList.remove('hidden');
  loadFeed();
  loadStories();
  loadTrending();
  loadAnalytics();
  refreshNotificationsBadge();
  refreshMyProfile();
}

async function loadStories() {
  const response = await fetch('/api/stories');
  const data = await response.json();
  document.getElementById('storiesRow').innerHTML = data.stories.length
    ? data.stories.map((story) => `
        <div class="story" onclick="showToast('${escapeHtml(story.text).replace(/'/g, '')}')">
          <div class="story-ring">${escapeHtml(story.emoji)}</div>
          <p>${escapeHtml(story.name.split(' ')[0])}</p>
          <span>@${escapeHtml(story.username)}</span>
        </div>`).join('')
    : '<p class="muted">No stories yet. Add yours!</p>';
}

async function addStory() {
  if (!requireLogin()) return;
  const text = prompt('Your story text:');
  if (!text) return;
  const emoji = prompt('Story emoji:', '🔥') || '✨';
  const response = await fetch('/api/stories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ text, emoji }),
  });
  if (!response.ok) {
    const data = await response.json();
    return showToast(data.error || 'Could not add story.');
  }
  showToast('Story added!');
  loadStories();
}

async function loadTrending() {
  const response = await fetch('/api/trending');
  const data = await response.json();
  document.getElementById('trendingList').innerHTML = data.trending.length
    ? data.trending.map((item) => `
        <div class="trending-item" onclick="searchTag('${item.tag}')">
          <span>${item.tag}</span><span class="muted">${item.count} posts</span>
        </div>`).join('')
    : '<p class="muted">Use #hashtags in posts to trend!</p>';
}

function searchTag(tag) {
  document.getElementById('searchInput').value = tag;
  showFeed();
}

async function refreshNotificationsBadge() {
  const badge = document.getElementById('notifBadge');
  if (!token) { badge.classList.add('hidden'); return; }
  const response = await fetch('/api/notifications', { headers: authHeaders() });
  if (!response.ok) return;
  const data = await response.json();
  badge.textContent = data.unread;
  badge.classList.toggle('hidden', data.unread === 0);
}

async function showNotifications() {
  if (!requireLogin()) return;
  hideAllViews();
  document.getElementById('notificationsView').classList.remove('hidden');
  const response = await fetch('/api/notifications', { headers: authHeaders() });
  const data = await response.json();
  document.getElementById('notificationsList').innerHTML = data.notifications.length
    ? data.notifications.map((item) => `
        <div class="notification-item ${item.is_read ? '' : 'unread'}">
          <div class="avatar">${escapeHtml(item.actor_avatar)}</div>
          <div>
            <p>${escapeHtml(item.message)}</p>
            <p class="muted">${escapeHtml(item.created_at)}</p>
          </div>
        </div>`).join('')
    : '<p class="empty">No notifications yet.</p>';
  await fetch('/api/notifications/read', { method: 'POST', headers: authHeaders() });
  refreshNotificationsBadge();
}

async function showSaved() {
  if (!requireLogin()) return;
  hideAllViews();
  document.getElementById('savedView').classList.remove('hidden');
  const response = await fetch('/api/bookmarks', { headers: authHeaders() });
  const data = await response.json();
  document.getElementById('savedList').innerHTML =
    data.posts.length ? data.posts.map(postHtml).join('') : '<p class="empty">No saved posts yet. Tap Save on any post.</p>';
}

async function toggleBookmark(postId) {
  if (!requireLogin()) return;
  const response = await fetch(`/api/posts/${postId}/bookmark`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not save post.');
  showToast(data.bookmarked ? 'Post saved!' : 'Removed from saved.');
  if (!document.getElementById('savedView').classList.contains('hidden')) showSaved();
  else loadFeed();
}

async function editPost(postId) {
  const content = prompt('Edit your post:');
  if (!content) return;
  const response = await fetch(`/api/posts/${postId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ content }),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not edit post.');
  showToast('Post updated!');
  loadFeed();
}

function toggleDarkMode() {
  const dark = document.body.classList.toggle('dark');
  localStorage.setItem('socialDarkMode', dark ? '1' : '0');
  document.getElementById('darkBtn').textContent = dark ? '☀️' : '🌙';
}

async function showPeople() {
  hideAllViews();
  document.getElementById('peopleView').classList.remove('hidden');

  const search = document.getElementById('searchInput')?.value.trim() || '';
  const response = await fetch(`/api/users?search=${encodeURIComponent(search)}`, { headers: authHeaders() });
  const data = await response.json();
  document.getElementById('peopleList').innerHTML = data.users.map((person) => `
    <article class="card person-card">
      <div class="avatar big">${escapeHtml(person.avatar)}</div>
      <h3>${escapeHtml(person.name)} ${person.verified ? '<span class="verified">✓</span>' : ''}</h3>
      <p class="muted">@${escapeHtml(person.username)}</p>
      <p>${escapeHtml(person.bio || '')}</p>
      <p class="muted">${person.followers} followers · ${person.postCount} posts</p>
      <button class="secondary-btn" onclick="showProfile(${person.id})">View Profile</button>
      <button class="follow-btn ${person.isFollowing ? 'following' : ''}" onclick="toggleFollow(${person.id})">
        ${person.isFollowing ? 'Following' : 'Follow'}
      </button>
    </article>`).join('');
}

async function showProfile(userId) {
  const [profileResponse, postsResponse] = await Promise.all([
    fetch(`/api/users/${userId}`, { headers: authHeaders() }),
    fetch(`/api/posts?userId=${userId}`, { headers: authHeaders() }),
  ]);
  const profileData = await profileResponse.json();
  const postsData = await postsResponse.json();
  if (!profileResponse.ok) return showToast(profileData.error || 'Profile not found.');

  const profile = profileData.profile;
  hideAllViews();
  document.getElementById('profileView').classList.remove('hidden');

  document.getElementById('profileHeader').innerHTML = `
    <div class="card profile-header">
      <div class="avatar big">${escapeHtml(profile.avatar)}</div>
      <h2>${escapeHtml(profile.name)} ${profile.verified ? '<span class="verified">✓</span>' : ''}</h2>
      <p class="muted">@${escapeHtml(profile.username)}</p>
      <p>${escapeHtml(profile.bio || '')}</p>
      <div class="stats">
        <div><strong>${profile.postCount}</strong><span>Posts</span></div>
        <div><strong>${profile.followers}</strong><span>Followers</span></div>
        <div><strong>${profile.following}</strong><span>Following</span></div>
      </div>
      ${user && user.id !== profile.id
        ? `<button class="follow-btn ${profile.isFollowing ? 'following' : ''}" onclick="toggleFollow(${profile.id}, true)">
             ${profile.isFollowing ? 'Following' : 'Follow'}
           </button>`
        : ''}
    </div>`;

  document.getElementById('profilePosts').innerHTML =
    postsData.posts.length ? postsData.posts.map(postHtml).join('') : '<p class="empty">No posts yet.</p>';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showMyProfile() {
  if (!user) {
    openAuth();
    showToast('Please login to see your profile.');
    return;
  }
  showProfile(user.id);
}

function requireLogin() {
  if (user && token) return true;
  openAuth();
  showToast('Please login first.');
  return false;
}

document.getElementById('postContent').addEventListener('input', (event) => {
  document.getElementById('charCount').textContent = `${event.target.value.length} / 500`;
});

document.getElementById('postForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!requireLogin()) return;
  const content = document.getElementById('postContent').value.trim();
  const imageUrl = document.getElementById('postImageUrl').value.trim();
  const mood = document.getElementById('postMood').value;
  const pollQuestion = document.getElementById('pollQuestion').value.trim();
  const pollOptions = document.getElementById('pollOptions').value.split(',').map((o) => o.trim()).filter(Boolean);
  const response = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ content, imageUrl, mood, pollQuestion, pollOptions }),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not post.');
  document.getElementById('postContent').value = '';
  document.getElementById('postImageUrl').value = '';
  document.getElementById('postMood').value = '';
  document.getElementById('pollQuestion').value = '';
  document.getElementById('pollOptions').value = '';
  launchConfetti();
  document.getElementById('charCount').textContent = '0 / 500';
  showToast('Post published!');
  loadFeed();
  loadTrending();
  refreshMyProfile();
});

async function toggleLike(postId) {
  if (!requireLogin()) return;
  const response = await fetch(`/api/posts/${postId}/like`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!response.ok) {
    const data = await response.json();
    return showToast(data.error || 'Could not like post.');
  }
  const profileVisible = !document.getElementById('profileView').classList.contains('hidden');
  if (profileVisible) showFeed();
  else loadFeed();
}

async function addComment(event, postId) {
  event.preventDefault();
  if (!requireLogin()) return;
  const input = document.getElementById(`comment-${postId}`);
  const response = await fetch(`/api/posts/${postId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ content: input.value.trim() }),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not comment.');
  showToast('Comment added!');
  loadFeed();
}

async function deletePost(postId) {
  const response = await fetch(`/api/posts/${postId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not delete post.');
  showToast('Post deleted.');
  loadFeed();
  refreshMyProfile();
}

async function toggleFollow(userId, fromProfile = false) {
  if (!requireLogin()) return;
  const response = await fetch(`/api/users/${userId}/follow`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not follow user.');
  showToast(data.following ? 'Following!' : 'Unfollowed.');
  if (fromProfile) showProfile(userId);
  else showPeople();
  refreshMyProfile();
}

function toggleEditProfile() {
  const form = document.getElementById('editProfileForm');
  form.classList.toggle('hidden');
  if (user) {
    document.getElementById('editName').value = user.name;
    document.getElementById('editAvatar').value = user.avatar || '😎';
    document.getElementById('editBio').value = user.bio || '';
  }
}

document.getElementById('editProfileForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const response = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      name: document.getElementById('editName').value,
      avatar: document.getElementById('editAvatar').value,
      bio: document.getElementById('editBio').value,
    }),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not update profile.');
  user = data.user;
  localStorage.setItem('socialUser', JSON.stringify(user));
  toggleEditProfile();
  showToast('Profile updated!');
  refreshMyProfile();
  loadFeed();
});

function openAuth() {
  if (user) {
    user = null;
    token = null;
    localStorage.removeItem('socialUser');
    localStorage.removeItem('socialToken');
    document.getElementById('sidebarAvatar').textContent = '😎';
    document.getElementById('sidebarName').textContent = 'Welcome!';
    document.getElementById('sidebarUsername').textContent = 'Login to post, like and follow';
    document.getElementById('sidebarBio').textContent = '';
    document.getElementById('statPosts').textContent = '0';
    document.getElementById('statFollowers').textContent = '0';
    document.getElementById('statFollowing').textContent = '0';
    updateSidebar(null);
    showToast('Logged out');
    loadFeed();
    return;
  }
  document.getElementById('authModal').classList.remove('hidden');
}

function closeAuth() {
  document.getElementById('authModal').classList.add('hidden');
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'register' : 'login';
  const isRegister = authMode === 'register';
  document.getElementById('authTitle').textContent = isRegister ? 'Create Account' : 'Login';
  document.getElementById('authSubmit').textContent = isRegister ? 'Register' : 'Login';
  document.getElementById('nameInput').classList.toggle('hidden', !isRegister);
  document.getElementById('usernameInput').classList.toggle('hidden', !isRegister);
  document.getElementById('authSwitchText').textContent = isRegister ? 'Already have an account?' : 'New user?';
  document.getElementById('authSwitchBtn').textContent = isRegister ? 'Login' : 'Create account';
}

document.getElementById('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    name: document.getElementById('nameInput').value,
    username: document.getElementById('usernameInput').value,
    email: document.getElementById('emailInput').value,
    password: document.getElementById('passwordInput').value,
  };
  const response = await fetch(`/api/auth/${authMode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Something went wrong.');

  user = data.user;
  token = data.token;
  localStorage.setItem('socialUser', JSON.stringify(user));
  localStorage.setItem('socialToken', token);
  closeAuth();
  showToast(`Welcome, ${user.name}`);
  refreshMyProfile();
  loadFeed();
  loadStories();
  loadTrending();
  loadAnalytics();
  refreshNotificationsBadge();
});

async function toggleReaction(postId, reaction) {
  if (!requireLogin()) return;
  const response = await fetch(`/api/posts/${postId}/react`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ reaction }),
  });
  if (!response.ok) {
    const data = await response.json();
    return showToast(data.error || 'Could not react.');
  }
  loadFeed();
}

async function votePoll(pollId, optionId) {
  if (!requireLogin()) return;
  const response = await fetch(`/api/polls/${pollId}/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ optionId }),
  });
  if (!response.ok) {
    const data = await response.json();
    return showToast(data.error || 'Could not vote.');
  }
  showToast('Vote counted! 📊');
  loadFeed();
}

function launchConfetti() {
  const colors = ['#ff5c8a', '#8b3df5', '#ffb020', '#1d9bf0', '#12b76a'];
  for (let i = 0; i < 42; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '3px';
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

let activeChatUserId = null;
let chatTimer = null;

async function showChat(userId = null) {
  if (!requireLogin()) return;
  hideAllViews();
  document.getElementById('chatView').classList.remove('hidden');
  const response = await fetch('/api/conversations', { headers: authHeaders() });
  const data = await response.json();
  document.getElementById('conversationList').innerHTML = data.conversations.map((item) => `
    <div class="conversation-item" onclick="openChat(${item.user.id})">
      <div class="avatar">${escapeHtml(item.user.avatar)}</div>
      <div>
        <strong>${escapeHtml(item.user.name)} ${item.user.verified ? '<span class="verified">✓</span>' : ''}</strong>
        <p class="muted">${escapeHtml(item.lastMessage || 'Say hi 👋')}</p>
      </div>
      ${item.unread ? `<span class="notif-badge" style="position:static">${item.unread}</span>` : ''}
    </div>`).join('');
  if (userId) openChat(userId);
  else if (!activeChatUserId && data.conversations.length) openChat(data.conversations[0].user.id);
  clearInterval(chatTimer);
  chatTimer = setInterval(() => {
    if (!document.getElementById('chatView').classList.contains('hidden') && activeChatUserId) {
      openChat(activeChatUserId, true);
    }
  }, 5000);
}

async function openChat(userId, silent = false) {
  activeChatUserId = userId;
  const response = await fetch(`/api/messages/${userId}`, { headers: authHeaders() });
  const data = await response.json();
  if (!response.ok) return;
  document.getElementById('chatTitle').innerHTML =
    `${data.user.avatar} ${escapeHtml(data.user.name)} ${data.user.verified ? '<span class="verified">✓</span>' : ''} <span class="muted">@${escapeHtml(data.user.username)}</span>`;
  const box = document.getElementById('chatMessages');
  box.innerHTML = data.messages.length
    ? data.messages.map((message) => `
        <div class="chat-bubble ${message.sender_id === user.id ? 'mine' : ''}">${escapeHtml(message.content)}</div>`).join('')
    : '<p class="empty">No messages yet. Say hi 👋</p>';
  box.scrollTop = box.scrollHeight;
  if (!silent) document.getElementById('chatInput').focus();
}

document.getElementById('chatForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!activeChatUserId) return showToast('Select a person first.');
  const input = document.getElementById('chatInput');
  const response = await fetch(`/api/messages/${activeChatUserId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ content: input.value.trim() }),
  });
  const data = await response.json();
  if (!response.ok) return showToast(data.error || 'Could not send message.');
  input.value = '';
  openChat(activeChatUserId, true);
});

async function loadAnalytics() {
  const box = document.getElementById('analyticsBox');
  if (!token) { box.innerHTML = '<p class="muted">Login to see your reach.</p>'; return; }
  const response = await fetch('/api/analytics/me', { headers: authHeaders() });
  if (!response.ok) return;
  const { analytics } = await response.json();
  const rows = [
    ['Posts', analytics.posts],
    ['Likes received', analytics.likesReceived],
    ['Reactions', analytics.reactionsReceived],
    ['Comments', analytics.commentsReceived],
    ['Followers', analytics.followers],
  ];
  const max = Math.max(1, ...rows.map((row) => row[1]));
  box.innerHTML = rows.map(([label, value]) => `
    <div class="analytics-row">
      <div><span>${label}</span><strong>${value}</strong></div>
      <div class="analytics-bar"><i style="width:${Math.round((value / max) * 100)}%"></i></div>
    </div>`).join('') +
    `<p class="muted">Total engagement: <strong>${analytics.totalEngagement}</strong> 🔥</p>`;
}

let searchTimer;
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (!document.getElementById('peopleView').classList.contains('hidden')) showPeople();
    else showFeed();
  }, 300);
});

if (localStorage.getItem('socialDarkMode') === '1') {
  document.body.classList.add('dark');
  document.getElementById('darkBtn').textContent = '☀️';
}

updateSidebar(null);
refreshMyProfile();
loadFeed();
loadStories();
loadTrending();
loadAnalytics();
refreshNotificationsBadge();
