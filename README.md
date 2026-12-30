# DevDetective — Premium Developer Explorer

**Prodesk IT Core Sprint 3 — The API Hunter**

A client-side, responsive application built with HTML, CSS, and vanilla ES-module
JavaScript. It retrieves public GitHub data through the official REST API.
No frameworks, backend or personal access token are required for this demo.

## Sprint coverage

| Phase | Features |
| --- | --- |
| P0: Base MVP | Username search, profile avatar/name/bio/join date/portfolio, native fetch, async/await, loading, 404 user-not-found |
| P1: Expansion | Chained repos_url request, five most recently updated public repositories, clickable links, human-readable dates |
| P2: Battle | Dual inputs, Promise.all, paginated public repository retrieval, reduce-based total stars, winner/loser/draw indicators |

Also includes responsive layout, input validation, keyboard-friendly controls,
rate-limit, offline and malformed-response handling, cancellation and timeouts.
The premium edition adds a violet-accent dashboard, light/dark theme selection
(saved locally), refined profile and repository cards, and proportional star
comparison bars. The bars compare totals against the larger result; they
are not a percentage of developer skill.

## How to run

1. Extract the ZIP and open the dev-detective folder in VS Code.
2. Right-click index.html and select Open with Live Server.
3. Search a public GitHub username, for example octocat.
4. Select Battle mode to compare two different usernames.

No npm installation is necessary. Serve the folder over HTTP rather than
opening index.html as a file because JavaScript uses ES modules.

## Files

- index.html — semantic layout and accessible controls
- styles.css — premium light/dark dashboard design and responsive components
- script.js — native Fetch API, state management, safe rendering and battle logic
- README.md — setup, QA and submission instructions
- PROMPTS.md — actual AI collaboration record

## How it works

1. Validate and trim the username, then GET
   https://api.github.com/users/{username}.
2. Parse the JSON and map avatar, name, handle, bio, joined date, portfolio URL
   and public statistics into the DOM.
3. Request the trusted repos_url from the response with sort=updated,
   direction=desc, type=owner and per_page=5 for the latest five repositories.
4. Battle mode uses Promise.all to fetch both users' profiles and repository
   chains simultaneously. Each chain follows all repository pages, rather than
   summing just five recent repositories. Total stars use Array.reduce with
   stargazers_count. Equal totals produce a draw.
5. HTTP failures, network failures and invalid JSON are handled without
   crashing; results are never silently replaced with fake data.

Official references:
- https://docs.github.com/en/rest/users/users#get-a-user
- https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user
- https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api

Only public repository stars are compared, including public fork repositories
returned by the owner endpoint. Stars indicate repository popularity, not
developer ability. Authentication is intentionally omitted; do not embed a
GitHub personal access token or API secret in client-side JavaScript. Public
API rate limits apply.

## QA checklist

| Action | Expected |
| --- | --- |
| Search octocat | Public profile and up to five recently updated public repos |
| Select a repository | Opens its GitHub page in a new tab |
| Search an empty username or <script> | Input validation; no network request |
| Search a nonexistent username | User Not Found (404), with retry |
| DevTools Network throttling (Slow 3G) | Loading indicator and cancel button |
| Turn network Offline and search | Network error; retry after restoring network |
| Compare two users | Total public repo stars, winner/loser or draw |
| Compare the same user | Equal stars: Draw |
| Resize to a mobile width (390px) | Responsive cards and controls, no page overflow |
| Tab and Enter | Keyboard access to forms, buttons and links |
| Switch theme, then reload | Theme changes and preference is retained |
| Compare stars | Bar lengths reflect the two total star counts |

To demonstrate the loading state for the compulsory QA video, open browser
DevTools, enable network throttling, then submit a search. Restore normal
network speed after demonstrating it. Use a valid but nonexistent username to
demonstrate 404 (an invalid username is rejected before a network request).
Record actual results, not assumed results.

## Premium edition verification

- JavaScript syntax check passed.
- Browser checks using simulated GitHub HTTP responses passed: loading,
  five latest repositories, 404, rate limit, network failure, invalid input,
  paginated star comparison, draw, mobile width and no uncaught exceptions.
- Theme toggling and preference persistence passed browser checks.
- Both comparison bars rendered; desktop and mobile layouts inspected.
- Local initial-screen Lighthouse accessibility: 100/100, with no failed
  binary accessibility audits in the final check.
- Real GitHub connectivity and deployed site still require verification on
  the user's computer; the local browser tests used simulated API responses.

## Submission

1. Push these five project files to a public GitHub repository.
2. Optionally deploy from main / (root) via GitHub Pages.
3. Record a 2–3 minute walkthrough including loading and the 404 fallback.
   Explain fetch(), async/await and Promise.all in your own words.
4. Complete the professional LinkedIn profile/action requested by the sprint,
   using truthful role and employment details. Tag the official company page
   if appropriate.
5. Save public repository and accessible video links on Prodesk; live link
   is optional. Obtain the receipt. Follow its instructions to create the
   final source ZIP with 2–4 screenshots, links.txt, manifest.json,
   README.md and PROMPTS.md. Exclude credentials, .git and video files.
6. Send one clean ZIP to the address and subject on your receipt (maximum 15 MB).

The source ZIP is not the final submission package. Add the real links,
receipt manifest, and your own screenshots only after completing those steps.
