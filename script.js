const API = 'https://api.github.com';
const numberFormat = new Intl.NumberFormat('en-US');
const formatNumber = value => numberFormat.format(Number.isFinite(value) ? value : 0);

export function validateUsername(value) {
  const username = String(value ?? '').trim();
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username) || username.includes('--')) {
    throw new Error('Enter a valid GitHub username: 1–39 letters or numbers, with single hyphens between characters.');
  }
  return username;
}

export function formatDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  }).format(date) : 'Not available';
}

export function safeURL(value, allowBare = false) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const text = value.trim();
  if (/^[\s]|[\u0000-\u001f\u007f]/.test(text)) return null;
  try {
    const candidate = allowBare && !/^[a-z][a-z\d+.-]*:/i.test(text)
      ? 'https://' + text : text;
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

class APIError extends Error {
  constructor(message, status = 0, title = 'Unable to load data') {
    super(message);
    this.status = status;
    this.title = title;
  }
}

const validateEndpoint = value => {
  const endpoint = new URL(value);
  if (endpoint.origin !== API || endpoint.username || endpoint.password ||
      !/^\/users\/[^/]+\/repos$/.test(endpoint.pathname)) {
    throw new APIError('GitHub returned an unexpected repository endpoint.');
  }
  return endpoint;
};

export async function requestJSON(url, { signal, fetchImpl = globalThis.fetch, user = '' } = {}) {
  let response;
  try {
    response = await fetchImpl(url, { method: 'GET', headers: { Accept: 'application/vnd.github+json' }, signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new APIError('Could not reach GitHub. Check your internet connection, then try again.');
  }
  if (!response.ok) {
    if (response.status === 404) throw new APIError(
      user ? `The GitHub account "${user}" was not found. Check the spelling and try another username.` : 'GitHub could not find the requested resource.',
      404, user ? 'User Not Found (404)' : 'Resource Not Found (404)'
    );
    if (response.status === 429 || response.status === 403) {
      const rawReset = response.headers?.get('x-ratelimit-reset');
      const reset = rawReset && Number.isFinite(Number(rawReset)) ? new Date(Number(rawReset) * 1000) : null;
      const resetMessage = reset && reset.getTime() > Date.now() ? ` Try again after ${reset.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}.` : ' Wait a while before trying again.';
      throw new APIError('GitHub has limited or denied this request.' + resetMessage, response.status, 'API rate limit or access restriction');
    }
    throw new APIError(`GitHub returned HTTP ${response.status}. Try again later.`, response.status);
  }
  try {
    return { data: await response.json(), headers: response.headers };
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new APIError('GitHub returned an unreadable JSON response. Try again.');
  }
}

export async function getUser(username, options = {}) {
  const valid = validateUsername(username);
  const { data } = await requestJSON(`${API}/users/${encodeURIComponent(valid)}`, { ...options, user: valid });
  if (!data || typeof data.login !== 'string' || typeof data.repos_url !== 'string') {
    throw new APIError('GitHub returned an unexpected profile format.');
  }
  validateEndpoint(data.repos_url);
  return data;
}

export async function getRepositories(profile, { all = false, ...options } = {}) {
  const url = validateEndpoint(profile.repos_url);
  url.searchParams.set('sort', 'updated');
  url.searchParams.set('direction', 'desc');
  url.searchParams.set('type', 'owner');
  url.searchParams.set('per_page', all ? '100' : '5');
  const collected = [];
  const ids = new Set();
  for (let page = 1; ; page++) {
    url.searchParams.set('page', String(page));
    const { data, headers } = await requestJSON(url.href, options);
    if (!Array.isArray(data) || data.some(repo => !repo || typeof repo.name !== 'string' ||
        !Number.isFinite(repo.stargazers_count) || repo.stargazers_count < 0)) {
      throw new APIError('GitHub returned an unexpected repository format.');
    }
    for (const repo of data) {
      const key = repo.id ?? repo.full_name ?? repo.name;
      if (!ids.has(key)) { ids.add(key); collected.push(repo); }
    }
    if (!all) return collected.slice(0, 5);
    const link = headers?.get('link');
    // Prefer the documented pagination header; use a full-page fallback
    // if that header is unavailable to the browser.
    if (link ? !/rel="next"/.test(link) : data.length < 100) break;
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  }
  return collected;
}

export function totalStars(repositories) {
  return repositories.reduce((total, repo) => total + repo.stargazers_count, 0);
}

export async function compareDevelopers(first, second, options = {}) {
  const load = async username => {
    const profile = await getUser(username, options);
    const repositories = await getRepositories(profile, { ...options, all: true });
    return { profile, repositories, stars: totalStars(repositories) };
  };
  // Both profiles and their repository chains are fetched concurrently.
  return Promise.all([load(first), load(second)]);
}

const node = (tag, className = '', content = '') => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== '') el.textContent = String(content);
  return el;
};
const append = (parent, ...children) => { parent.append(...children); return parent; };
const link = (label, url, className = '') => {
  const valid = safeURL(url);
  if (!valid) return node('span', className, label);
  const a = node('a', className, label);
  a.href = valid;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};

function identity(profile) {
  const name = profile.name?.trim() || profile.login;
  const avatar = node('div', 'avatar-frame', name.slice(0, 2).toUpperCase());
  const url = safeURL(profile.avatar_url);
  if (url?.startsWith('https:')) {
    const img = node('img');
    img.src = url;
    img.alt = '';
    img.addEventListener('error', () => img.remove(), { once: true });
    avatar.append(img);
  }
  avatar.setAttribute('aria-hidden', 'true');
  const info = append(node('div', 'identity'), node('h2', '', name),
    node('p', 'handle', '@' + profile.login),
    node('p', 'joined', 'Joined ' + formatDate(profile.created_at)));
  return append(node('div', 'profile-top'), avatar, info);
}

function statistics(profile) {
  return append(node('div', 'stats'), ...[
    ['Repositories', profile.public_repos], ['Followers', profile.followers], ['Following', profile.following]
  ].map(([label, value]) => append(node('div', 'stat'), node('strong', '', formatNumber(value)), node('span', '', label))));
}

function profileDetails(profile) {
  const list = node('dl', 'details');
  const portfolio = safeURL(profile.blog, true);
  for (const [label, value] of [
    ['Location', node('span', '', profile.location || 'Not provided')],
    ['Company', node('span', '', profile.company || 'Not provided')],
    ['Portfolio', portfolio ? link(profile.blog, portfolio) : node('span', '', 'Not provided')]
  ]) {
    list.append(append(node('div'), node('dt', '', label), append(node('dd'), value)));
  }
  return list;
}

function profileCard(profile) {
  return append(node('article', 'panel profile-card'), identity(profile),
    node('p', 'bio', profile.bio || 'This developer has not added a bio.'),
    statistics(profile), profileDetails(profile),
    link('View GitHub profile ↗', profile.html_url || `https://github.com/${encodeURIComponent(profile.login)}`, 'button secondary profile-link'));
}

function repoPanel(repositories, warning = '') {
  const panel = node('section', 'panel');
  panel.append(append(node('div', 'panel-title'), append(node('div'), node('h2', '', 'Latest repositories'),
    node('small', '', 'Recently updated public repositories')),
    ...(!warning && repositories.length ? [node('span', 'repo-count', repositories.length + ' shown')] : [])));
  if (warning) {
    panel.append(node('p', 'inline-state inline-error', warning));
    return panel;
  }
  if (!repositories.length) {
    panel.append(node('p', 'inline-state', 'No public repositories found.'));
    return panel;
  }
  const list = node('ul', 'repo-list');
  for (const repo of repositories) {
    const item = node('li', 'repo');
    const meta = node('div', 'repo-meta');
    if (repo.language) {
      const dot = node('span', 'language-dot');
      dot.setAttribute('aria-hidden', 'true');
      meta.append(append(node('span'), dot, node('span', '', repo.language)));
    }
    meta.append(node('span', '', '★ ' + formatNumber(repo.stargazers_count) + ' stars'),
      node('span', '', 'Updated ' + formatDate(repo.updated_at)));
    item.append(link(repo.name + ' ↗', repo.html_url, 'repo-name'),
      node('p', 'repo-description', repo.description || 'No description provided.'), meta);
    list.append(item);
  }
  panel.append(list);
  return panel;
}

function battleCard(result, outcome) {
  const { profile, stars, repositories } = result;
  const card = node('article', 'panel battle-card ' + outcome.toLowerCase());
  card.append(node('span', 'result-tag', outcome), identity(profile),
    node('p', 'bio', profile.bio || 'No bio provided.'), statistics(profile),
    append(node('div', 'stars'), append(node('div'), node('span', '', 'Total public repository stars'),
      node('div', 'joined', `${formatNumber(repositories.length)} repositories counted`)), node('strong', '', formatNumber(stars))),
    link('View GitHub profile ↗', profile.html_url || `https://github.com/${encodeURIComponent(profile.login)}`, 'button secondary profile-link'));
  return card;
}

function comparisonBars(a, b) {
  const bars = node('div', 'comparison-bars');
  const maximum = Math.max(a.stars, b.stars, 1);
  for (const result of [a, b]) {
    const label = append(node('div', 'bar-label'), node('span', '', '@' + result.profile.login),
      node('span', '', formatNumber(result.stars) + ' stars'));
    const outcome = a.stars === b.stars ? 'draw' : result.stars === maximum ? 'winner' : 'loser';
    const fill = node('span', 'bar-fill ' + outcome);
    fill.style.width = (result.stars / maximum * 100) + '%';
    const track = append(node('div', 'bar-track'), fill);
    track.setAttribute('aria-hidden', 'true');
    bars.append(append(node('div'), label, track));
  }
  return bars;
}

function startApp() {
  const get = id => document.getElementById(id);
  const forms = { search: get('search-form'), battle: get('battle-form') };
  const inputs = [get('username'), get('user-one'), get('user-two')];
  const [username, first, second] = inputs;
  const states = ['loading', 'error', 'idle', 'profile-results', 'battle-results'];
  let mode = 'search';
  let operation = null;
  let lastTask = null;
  const themeToggle = get('theme-toggle');
  function applyTheme(theme) {
    const light = theme === 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]').content = light ? '#ffffff' : '#10121b';
    themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    get('theme-label').textContent = light ? 'Dark mode' : 'Light mode';
    get('theme-symbol').textContent = light ? '☾' : '☀';
    try { localStorage.setItem('devdetective-theme', light ? 'light' : 'dark'); }
    catch { /* Theme still works if storage is unavailable. */ }
  }
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('devdetective-theme') || 'dark'; }
  catch { /* Use the default theme. */ }
  applyTheme(savedTheme);
  themeToggle.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  });

  function state(next, announcement = '') {
    for (const stateId of states) get(stateId).hidden = stateId !== next;
    get('results').setAttribute('aria-busy', String(next === 'loading'));
    get('search-submit').disabled = next === 'loading';
    get('battle-submit').disabled = next === 'loading';
    get('announcement').textContent = announcement;
  }

  function clearValidation() {
    for (const input of inputs) input.removeAttribute('aria-invalid');
    get('input-error').hidden = true;
    get('input-error').textContent = '';
  }

  function validated(input) {
    try {
      return validateUsername(input.value);
    } catch (error) {
      input.setAttribute('aria-invalid', 'true');
      get('input-error').textContent = error.message;
      get('input-error').hidden = false;
      input.focus();
      return null;
    }
  }

  function stop() {
    if (operation) {
      clearTimeout(operation.timeout);
      operation.controller.abort();
      operation = null;
    }
  }

  function idle() {
    get('idle-title').textContent = mode === 'search' ? 'Search for a developer' : 'Ready for a battle?';
    get('idle-message').textContent = mode === 'search'
      ? 'Enter a GitHub username to view their public profile.'
      : 'Enter two usernames to compare the total stars across their public repositories.';
    state('idle', 'Ready.');
  }

  function changeMode(next) {
    if (mode === next) return;
    stop();
    clearValidation();
    mode = next;
    lastTask = null;
    forms.search.hidden = mode !== 'search';
    forms.battle.hidden = mode !== 'battle';
    get('mode-search').setAttribute('aria-pressed', String(mode === 'search'));
    get('mode-battle').setAttribute('aria-pressed', String(mode === 'battle'));
    get('examples').hidden = mode !== 'search';
    get('mode-description').textContent = mode === 'search'
      ? 'Find a public GitHub profile by username.'
      : 'Compare the total public repository stars of two GitHub users.';
    idle();
  }

  function showError(error, timedOut = false) {
    get('error-title').textContent = timedOut ? 'Request timed out' : error instanceof APIError ? error.title : 'Unable to load data';
    get('error-message').textContent = timedOut
      ? 'The request took too long. Check your connection and try again.'
      : error instanceof APIError ? error.message : 'An unexpected error occurred. Please try again.';
    state('error', get('error-title').textContent + '. ' + get('error-message').textContent);
  }

  async function execute(task) {
    stop();
    lastTask = task;
    const controller = new AbortController();
    const current = { controller, timedOut: false, timeout: null };
    operation = current;
    current.timeout = setTimeout(() => { current.timedOut = true; controller.abort(); }, task.mode === 'battle' ? 60000 : 25000);
    get('loading-message').textContent = task.mode === 'battle'
      ? 'Fetching both profiles and all public repository pages. This may take a moment.'
      : 'Fetching public GitHub profile and recent repositories.';
    state('loading', 'Loading GitHub data.');
    const options = { signal: controller.signal };
    try {
      if (task.mode === 'search') {
        const profile = await getUser(task.users[0], options);
        let repositories = [];
        let warning = '';
        try {
          repositories = await getRepositories(profile, options);
        } catch (error) {
          if (controller.signal.aborted) throw error;
          warning = error instanceof APIError ? error.message : 'Could not retrieve repositories. Search again to retry.';
        }
        if (operation !== current) return;
        get('profile-results').replaceChildren(profileCard(profile), repoPanel(repositories, warning));
        state('profile-results', warning ? 'Profile loaded. Repositories unavailable.' : `Profile loaded for ${profile.login}.`);
      } else {
        const [a, b] = await compareDevelopers(task.users[0], task.users[1], options);
        if (operation !== current) return;
        const tie = a.stars === b.stars;
        const aWins = a.stars > b.stars;
        const winner = aWins ? a : b;
        const summary = append(node('div', 'battle-summary'), node('h2', '', tie ? 'It’s a tie!' : `@${winner.profile.login} wins!`),
          node('p', '', tie ? 'Both developers have the same total public repository stars.'
            : `${formatNumber(Math.abs(a.stars - b.stars))} more stars across public repositories. Stars are not a measure of developer skill.`));
        summary.append(comparisonBars(a, b));
        get('battle-results').replaceChildren(summary, battleCard(a, tie ? 'Draw' : aWins ? 'Winner' : 'Loser'),
          battleCard(b, tie ? 'Draw' : aWins ? 'Loser' : 'Winner'));
        state('battle-results', summary.textContent);
      }
    } catch (error) {
      if (operation !== current) return;
      showError(error, current.timedOut);
      // Stop sibling requests when one battle account fails.
      controller.abort();
    } finally {
      clearTimeout(current.timeout);
      if (operation === current) operation = null;
    }
  }

  forms.search.addEventListener('submit', event => {
    event.preventDefault();
    clearValidation();
    const valid = validated(username);
    if (valid) { username.value = valid; void execute({ mode: 'search', users: [valid] }); }
  });
  forms.battle.addEventListener('submit', event => {
    event.preventDefault();
    clearValidation();
    const a = validated(first);
    if (!a) return;
    const b = validated(second);
    if (!b) return;
    first.value = a;
    second.value = b;
    void execute({ mode: 'battle', users: [a, b] });
  });
  for (const input of inputs) input.addEventListener('input', clearValidation);
  get('mode-search').addEventListener('click', () => changeMode('search'));
  get('mode-battle').addEventListener('click', () => changeMode('battle'));
  get('examples').addEventListener('click', event => {
    const button = event.target.closest('[data-user]');
    if (!button) return;
    username.value = button.dataset.user;
    forms.search.requestSubmit();
  });
  get('cancel').addEventListener('click', () => { stop(); idle(); });
  get('retry').addEventListener('click', () => { if (lastTask) void execute(lastTask); });
  idle();
}

if (typeof document !== 'undefined' && document.getElementById('search-form')) startApp();
