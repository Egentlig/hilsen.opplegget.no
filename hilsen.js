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

let exchanges = [];
let matches = [];
let author = '';
let selected;

function groupGreetings(greetings) {
    const groups = [];
    const latestByChannel = new Map();
    greetings.sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
    for (const greeting of greetings) {
        let group = latestByChannel.get(greeting.channel);
        if (!group || Date.parse(group[0].created) - Date.parse(greeting.created) > 3_600_000) {
            group = [];
            groups.push(group);
            latestByChannel.set(greeting.channel, group);
        }
        group.unshift(greeting);
    }
    return groups;
}

function createExchange(group) {
    const exchange = document.createElement('article');
    exchange.className = 'ds-card exchange';
    exchange.dataset.color = 'neutral';
    exchange.append(...group.map(createCard));
    return exchange;
}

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
    quotes.append(...matches.slice(start, start + 24).map(createExchange));
    more.hidden = quotes.childElementCount >= matches.length;
    statusMessage.classList.toggle('ds-sr-only', matches.length > 0);
    statusMessage.textContent = matches.length
        ? `Viser ${quotes.childElementCount} av ${matches.length} samtaler.`
        : exchanges.length ? 'Ingen treff. Prøv et annet søk eller en annen avsender.' : 'Ingen hilsener ennå.';
}

function filterGreetings() {
    const query = search.value.trim().toLowerCase();
    const isMatch = greeting =>
        (!author || greeting.username === author) &&
        `${greeting.message} ${greeting.username} ${greeting.channel}`.toLowerCase().includes(query);
    matches = exchanges.filter(group => group.some(isMatch));
    document.querySelector('#count').textContent = `(${matches.flat().filter(isMatch).length})`;
    random.disabled = matches.length === 0;
    quotes.replaceChildren();
    appendPage();
}

function showExchange(group) {
    selected = group;
    document.querySelector('#selected').replaceChildren(createExchange(group));
    dialog.scrollTop = 0;
    document.querySelector('#another').hidden = matches.length < 2;
    if (!dialog.open) dialog.showModal();
}

function showRandom() {
    const choices = matches.filter(group => group !== selected);
    showExchange(choices[Math.floor(Math.random() * choices.length)] || matches[0]);
    history.replaceState(null, '', `#hilsen-${selected[0].created}`);
}

function openLinkedGreeting() {
    const exchange = exchanges.find(group => group.some(entry => location.hash === `#hilsen-${entry.created}`));
    if (exchange) showExchange(exchange);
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
        exchanges = groupGreetings(await response.json());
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
