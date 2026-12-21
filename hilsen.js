const theme = document.querySelector('#theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const search = document.querySelector('#search');
const authors = document.querySelectorAll('#authors button');
const quotes = document.querySelector('#quotes');
const statusMessage = document.querySelector('#status');
const more = document.querySelector('#more');
const retry = document.querySelector('#retry');
const random = document.querySelector('#random');
const dialog = document.querySelector('dialog');
const formatter = new Intl.DateTimeFormat('nb-NO', {
    timeZone: 'Europe/Oslo', dateStyle: 'medium', timeStyle: 'short'
});

let greetings = [];
let matches = [];
let author = '';
let selected;
let preferredTheme;

try {
    preferredTheme = localStorage.getItem('theme');
} catch {
    // Storage may be disabled.
}

function updateTheme() {
    const scheme = preferredTheme || (systemTheme.matches ? 'dark' : 'light');
    document.documentElement.dataset.colorScheme = scheme;
    theme.setAttribute('aria-pressed', String(scheme === 'dark'));
}

theme.addEventListener('click', () => {
    preferredTheme = document.documentElement.dataset.colorScheme === 'dark' ? 'light' : 'dark';
    updateTheme();
    try {
        localStorage.setItem('theme', preferredTheme);
    } catch {
        // The selection still applies to this page.
    }
});
systemTheme.addEventListener('change', updateTheme);
updateTheme();

function createCard(greeting) {
    const card = document.querySelector('#card').content.firstElementChild.cloneNode(true);
    card.classList.add(greeting.username === 'ArTFul1985' ? 'artful' : 'egentlig');
    card.querySelector('blockquote').textContent = greeting.message;
    card.querySelector('strong').textContent = greeting.username;
    card.querySelector('figcaption span').textContent = greeting.channel;
    card.querySelector('a').href = `#hilsen-${greeting.created}`;
    const time = card.querySelector('time');
    time.dateTime = greeting.created;
    time.textContent = formatter.format(new Date(greeting.created));
    return card;
}

function appendPage() {
    const start = quotes.childElementCount;
    quotes.append(...matches.slice(start, start + 24).map(createCard));
    more.hidden = quotes.childElementCount >= matches.length;
    statusMessage.classList.toggle('ds-sr-only', matches.length > 0);
    statusMessage.textContent = matches.length
        ? `Viser ${quotes.childElementCount} av ${matches.length} hilsener.`
        : greetings.length ? 'Ingen treff. Prøv et annet søk eller en annen avsender.' : 'Ingen hilsener ennå.';
}

function filterGreetings() {
    const query = search.value.trim().toLowerCase();
    matches = greetings.filter(greeting =>
        (!author || greeting.username === author) &&
        `${greeting.message} ${greeting.username} ${greeting.channel}`.toLowerCase().includes(query)
    );
    document.querySelector('#count').textContent = `(${matches.length})`;
    random.disabled = matches.length === 0;
    quotes.replaceChildren();
    appendPage();
}

function showGreeting(greeting) {
    selected = greeting;
    document.querySelector('#selected').replaceChildren(createCard(greeting));
    document.querySelector('#another').hidden = matches.length < 2;
    if (!dialog.open) dialog.showModal();
}

function showRandom() {
    const choices = matches.filter(greeting => greeting !== selected);
    showGreeting(choices[Math.floor(Math.random() * choices.length)] || matches[0]);
    history.replaceState(null, '', `#hilsen-${selected.created}`);
}

function openLinkedGreeting() {
    const greeting = greetings.find(entry => location.hash === `#hilsen-${entry.created}`);
    if (greeting) showGreeting(greeting);
    else dialog.close();
}

dialog.addEventListener('close', () => {
    if (location.hash.startsWith('#hilsen-')) {
        history.replaceState(null, '', location.pathname + location.search);
    }
});
window.addEventListener('hashchange', openLinkedGreeting);
random.addEventListener('click', showRandom);
document.querySelector('#another').addEventListener('click', showRandom);
more.addEventListener('click', () => {
    const start = quotes.childElementCount;
    appendPage();
    quotes.children[start].querySelector('a').focus();
});
search.addEventListener('input', filterGreetings);
authors.forEach(button => button.addEventListener('click', () => {
    author = button.dataset.author;
    authors.forEach(option => {
        option.setAttribute('aria-pressed', String(option === button));
        if (option === button) delete option.dataset.variant;
        else option.dataset.variant = 'tertiary';
    });
    filterGreetings();
}));

async function loadGreetings() {
    retry.hidden = true;
    search.disabled = true;
    authors.forEach(button => button.disabled = true);
    statusMessage.textContent = 'Henter hilsener …';
    try {
        const response = await fetch('https://api.j4d.dev/v0/twitch/community-entry/hilsen');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        greetings = await response.json();
        filterGreetings();
        openLinkedGreeting();
        search.disabled = false;
        authors.forEach(button => button.disabled = false);
    } catch (error) {
        console.error(error);
        statusMessage.textContent = 'Kunne ikke hente hilsener.';
        retry.hidden = false;
    }
}

retry.addEventListener('click', loadGreetings);
loadGreetings();
