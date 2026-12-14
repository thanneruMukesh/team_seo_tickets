class ConversionHistory extends HTMLElement {
    constructor() {
        super();
        this.storageKey = 'team-seo-conversion-history';
        this.maxAge = 7 * 24 * 60 * 60 * 1000;
        this.entries = [];
        this.cleanupTimer = null;
        this.template = `
            <style>
                conversion-history {
                    display: block;
                }
                conversion-history .history-step {
                    display: flex;
                    align-items: baseline;
                    gap: 10px;
                    margin: 32px 0 16px;
                }
                conversion-history .history-step .step-num {
                    font-family: var(--font-mono);
                    font-size: 12px;
                    color: var(--accent-ink);
                    background: var(--accent-soft);
                    border: 1px solid var(--accent-soft-line);
                    width: 22px;
                    height: 22px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }
                conversion-history .history-step .step-title {
                    font-size: 13px;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: .05em;
                    color: var(--ink-soft);
                }
                conversion-history .history-panel {
                    background: var(--paper-raised);
                    border: 1px solid var(--line);
                    border-radius: var(--radius-lg);
                    padding: 24px;
                }
                conversion-history .history-head,
                conversion-history .history-item {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                }
                conversion-history .history-head {
                    margin-bottom: 12px;
                }
                conversion-history .history-head .hint {
                    margin: 0;
                    color: var(--ink-faint);
                    font-size: 12px;
                }
                conversion-history .history-list {
                    display: grid;
                    gap: 8px;
                    min-height: 120px;
                    max-height: 190px;
                    overflow-y: auto;
                    padding-right: 6px;
                }
                conversion-history .history-item {
                    background: var(--paper);
                    border: 1px solid var(--line);
                    border-radius: var(--radius-sm);
                    padding: 10px 12px;
                }
                conversion-history .history-info {
                    min-width: 0;
                }
                conversion-history .history-name {
                    margin: 0;
                    color: var(--ink);
                    font-size: 13px;
                    font-weight: 600;
                    overflow-wrap: anywhere;
                }
                conversion-history .history-date {
                    margin: 4px 0 0;
                    color: var(--ink-soft);
                    font-size: 11px;
                }
                conversion-history .history-details {
                    margin-top: 8px;
                    color: var(--ink-soft);
                    font-size: 12px;
                    line-height: 1.6;
                }
                conversion-history .history-details summary {
                    cursor: pointer;
                }
                conversion-history .history-settings {
                    margin: 6px 0 0;
                    padding-left: 18px;
                    overflow-wrap: anywhere;
                }
                conversion-history .history-actions {
                    display: flex;
                    flex-shrink: 0;
                    gap: 8px;
                }
                conversion-history .history-empty {
                    margin: 0;
                    color: var(--ink-soft);
                    font-size: 13px;
                }
                conversion-history .act {
                    border: none;
                    border-radius: 100px;
                    padding: 11px 20px;
                    font-size: 13px;
                    font-weight: 600;
                    font-family: var(--font-body);
                    cursor: pointer;
                }
                conversion-history .btn-secondary {
                    background: transparent;
                    color: var(--ink-soft);
                    border: 1px solid var(--line-strong);
                }
                conversion-history .btn-secondary:hover {
                    border-color: var(--ink-faint);
                    color: var(--ink);
                }
                conversion-history button:disabled {
                    opacity: .5;
                    cursor: not-allowed;
                }
                @media (max-width: 520px) {
                    conversion-history .history-head,
                    conversion-history .history-item {
                        align-items: flex-start;
                        flex-direction: column;
                    }
                    conversion-history .history-panel {
                        padding: 16px;
                    }
                }
            </style>
            <div class="history-step">
                <span class="step-num">H</span>
                <span class="step-title">Conversion history</span>
            </div>
            <div class="history-panel">
                <div class="history-head">
                    <p class="hint">Generated code and conversion settings are saved in this browser for 7 days.</p>
                    <button class="act btn-secondary" data-action="clear" type="button">Delete all history</button>
                </div>
                <div class="history-list" aria-live="polite"></div>
            </div>
        `;
    }

    connectedCallback() {
        if (this.initialized) return;
        this.innerHTML = this.template;
        this.historyList = this.querySelector('.history-list');
        this.clearHistoryButton = this.querySelector('[data-action="clear"]');
        this.clearHistoryButton.addEventListener('click', () => this.clearHistory());
        this.initialized = true;
        this.loadHistory();
    }

    disconnectedCallback() {
        clearTimeout(this.cleanupTimer);
    }

    save(html, sourceDetails) {
        const now = Date.now();
        const entry = {
            id: now + '-' + Math.random().toString(36).slice(2),
            name: sourceDetails.name,
            source: sourceDetails.source,
            html,
            settings: this.captureSettings(),
            createdAt: now
        };
        const nextEntries = [entry, ...this.entries].filter(item =>
            this.isValidEntry(item) && item.createdAt <= now && now - item.createdAt < this.maxAge
        );
        try {
            this.persist(nextEntries);
        } catch (error) {
            this.reportError('Conversion succeeded, but history could not be saved: ' + error.message);
            return false;
        }
        this.entries = nextEntries;
        this.render();
        this.scheduleCleanup();
        return true;
    }

    captureSettings() {
        const classFields = [
            ['cls-wrapper', 'Output wrapper'],
            ['cls-h1', 'h1'],
            ['cls-h2', 'h2'],
            ['cls-h3', 'h3'],
            ['cls-p', 'p'],
            ['cls-ul', 'ul'],
            ['cls-ol', 'ol'],
            ['cls-li', 'li'],
            ['cls-a', 'a'],
            ['cls-table', 'table'],
            ['st-wrapper', 'Accordion outer wrapper'],
            ['st-header', 'Intro block div'],
            ['st-h1', 'Intro h1'],
            ['st-hr', 'Intro hr'],
            ['st-ul', 'Accordion ul'],
            ['st-toggle', 'H2 holder div'],
            ['st-h2-first', 'First h2'],
            ['st-h2', 'Other h2'],
            ['st-panel', 'Accordion panel']
        ];
        return {
            options: [
                ['Footer page structure', this.getCheckboxValue('classes-on')],
                ['Accordion structure', this.getCheckboxValue('struct-on')],
                ['Convert links to Laravel', this.getCheckboxValue('cls-laravel-links')]
            ],
            classes: classFields
                .map(([id, label]) => {
                    const input = document.getElementById(id);
                    return { label, value: input ? input.value.trim() : '' };
                })
                .filter(field => field.value)
        };
    }

    getCheckboxValue(id) {
        const checkbox = document.getElementById(id);
        return Boolean(checkbox && checkbox.checked);
    }

    isValidEntry(entry) {
        return entry && typeof entry.id === 'string' &&
            typeof entry.name === 'string' && typeof entry.source === 'string' &&
            typeof entry.html === 'string' && Number.isFinite(entry.createdAt) &&
            entry.settings && Array.isArray(entry.settings.options) &&
            entry.settings.options.every(option =>
                Array.isArray(option) && typeof option[0] === 'string' && typeof option[1] === 'boolean'
            ) &&
            Array.isArray(entry.settings.classes) &&
            entry.settings.classes.every(field =>
                field && typeof field.label === 'string' && typeof field.value === 'string'
            );
    }

    persist(entries) {
        if (entries.length) {
            localStorage.setItem(this.storageKey, JSON.stringify(entries));
        } else {
            localStorage.removeItem(this.storageKey);
        }
    }

    loadHistory() {
        let stored;
        try {
            const serialized = localStorage.getItem(this.storageKey);
            stored = serialized ? JSON.parse(serialized) : [];
        } catch (error) {
            this.render();
            this.reportError('Could not load conversion history: ' + error.message);
            return;
        }
        if (!Array.isArray(stored)) {
            this.render();
            this.reportError('Could not load conversion history: saved data has an invalid format.');
            return;
        }
        const now = Date.now();
        this.entries = stored.filter(entry =>
            this.isValidEntry(entry) && entry.createdAt <= now && now - entry.createdAt < this.maxAge
        );
        try {
            this.persist(this.entries);
        } catch (error) {
            this.reportError('Expired history could not be removed: ' + error.message);
        }
        this.render();
        this.scheduleCleanup();
    }

    render() {
        this.historyList.replaceChildren();
        if (!this.entries.length) {
            const empty = document.createElement('p');
            empty.className = 'history-empty';
            empty.textContent = 'No conversions saved yet.';
            this.historyList.appendChild(empty);
            this.clearHistoryButton.disabled = true;
            return;
        }
        this.clearHistoryButton.disabled = false;
        this.entries.forEach(entry => this.renderEntry(entry));
    }

    renderEntry(entry) {
        const row = document.createElement('div');
        row.className = 'history-item';
        const info = document.createElement('div');
        info.className = 'history-info';
        const name = document.createElement('p');
        name.className = 'history-name';
        name.textContent = entry.name + ' — ' + entry.source;
        const date = document.createElement('p');
        date.className = 'history-date';
        date.textContent = new Date(entry.createdAt).toLocaleString();
        const details = document.createElement('details');
        details.className = 'history-details';
        const summary = document.createElement('summary');
        summary.textContent = 'View conversion settings';
        const settingsList = document.createElement('ul');
        settingsList.className = 'history-settings';
        entry.settings.options.forEach(([label, enabled]) => {
            const item = document.createElement('li');
            item.textContent = label + ': ' + (enabled ? 'On' : 'Off');
            settingsList.appendChild(item);
        });
        if (entry.settings.classes.length) {
            entry.settings.classes.forEach(field => {
                const item = document.createElement('li');
                item.textContent = field.label + ': ' + field.value;
                settingsList.appendChild(item);
            });
        } else {
            const item = document.createElement('li');
            item.textContent = 'No custom classes set';
            settingsList.appendChild(item);
        }
        details.append(summary, settingsList);
        info.append(name, date, details);

        const actions = document.createElement('div');
        actions.className = 'history-actions';
        const viewButton = document.createElement('button');
        viewButton.className = 'act btn-secondary';
        viewButton.type = 'button';
        viewButton.textContent = 'View code';
        viewButton.addEventListener('click', () => {
            this.dispatchEvent(new CustomEvent('history-load', {
                bubbles: true,
                detail: { name: entry.name, html: entry.html, date: date.textContent }
            }));
        });
        const deleteButton = document.createElement('button');
        deleteButton.className = 'act btn-secondary';
        deleteButton.type = 'button';
        deleteButton.textContent = 'Delete';
        deleteButton.addEventListener('click', () => this.deleteEntry(entry.id));
        actions.append(viewButton, deleteButton);
        row.append(info, actions);
        this.historyList.appendChild(row);
    }

    scheduleCleanup() {
        clearTimeout(this.cleanupTimer);
        if (!this.entries.length) return;
        const nextExpiry = Math.min(...this.entries.map(entry => entry.createdAt + this.maxAge));
        this.cleanupTimer = setTimeout(() => {
            const now = Date.now();
            const nextEntries = this.entries.filter(entry =>
                entry.createdAt <= now && now - entry.createdAt < this.maxAge
            );
            if (nextEntries.length !== this.entries.length) {
                try {
                    this.persist(nextEntries);
                    this.entries = nextEntries;
                    this.render();
                } catch (error) {
                    this.reportError('Expired history could not be removed: ' + error.message);
                    this.cleanupTimer = setTimeout(() => this.scheduleCleanup(), 60 * 1000);
                    return;
                }
            }
            this.scheduleCleanup();
        }, nextExpiry <= Date.now() ? 60 * 1000 : nextExpiry - Date.now());
    }

    deleteEntry(id) {
        const nextEntries = this.entries.filter(entry => entry.id !== id);
        try {
            this.persist(nextEntries);
        } catch (error) {
            this.reportError('Could not delete this history entry: ' + error.message);
            return;
        }
        this.entries = nextEntries;
        this.render();
        this.scheduleCleanup();
    }

    clearHistory() {
        try {
            this.persist([]);
        } catch (error) {
            this.reportError('Could not delete conversion history: ' + error.message);
            return;
        }
        this.entries = [];
        this.render();
        this.scheduleCleanup();
    }

    reportError(message) {
        this.dispatchEvent(new CustomEvent('history-error', {
            bubbles: true,
            detail: { message }
        }));
    }
}

customElements.define('conversion-history', ConversionHistory);
