# AI Collaboration Log — Core Sprint 3

## Engineering decisions

- Use native fetch() and async/await so the implementation meets Phase 1 and 2.
- Validate usernames before making requests.
- Parse JSON safely and render external text using textContent.
- Chain the repository endpoint returned by the profile.
- Fetch all pages for Battle Mode, using Promise.all and reduce.
- Handle 404, offline, rate-limit, timeout, empty repos and ties.
- Do not expose credentials or use a client-side personal access token.
- Keep a static five-file project that works with Live Server and GitHub Pages.


## Further work

Record any additional prompts you actually use, changes you accept, and
test results you see. Do not claim live API checks, deployment, or submission
until you have actually performed them.
