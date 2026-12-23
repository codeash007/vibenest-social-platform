# Security notes

User-controlled avatar and story values are escaped before HTML insertion. Keep using `escapeHtml` or DOM APIs for new user-generated content.

The application still needs rate limiting, token revocation, stronger input limits, and a production persistence review before public deployment.
