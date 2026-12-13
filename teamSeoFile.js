const PDFJS_SOURCES = [
    { lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js' },
    { lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js' },
    { lib: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js', worker: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js' }
];
function loadScriptTag(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => reject(new Error('Failed to load ' + src));
        document.head.appendChild(s);
    });
}
let pdfjsReadyPromise = null;
function ensurePdfJs() {
    if (pdfjsReadyPromise) return pdfjsReadyPromise;
    pdfjsReadyPromise = (async () => {
        for (const source of PDFJS_SOURCES) {
            try {
                if (!window.pdfjsLib) {
                    await loadScriptTag(source.lib);
                }
                if (window.pdfjsLib && window.pdfjsLib.getDocument) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = source.worker;
                    return true;
                }
            } catch (e) {
                // try the next CDN
            }
        }
        throw new Error('Could not load the PDF engine from any source. Check your internet connection, or your network/firewall may be blocking cdnjs.cloudflare.com, cdn.jsdelivr.net, and unpkg.com.');
    })();
    return pdfjsReadyPromise;
}
let docxArrayBuffer = null;
let pdfArrayBuffer = null;
let baseFileName = "output";
let activeSource = "upload";
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileName = document.getElementById('fileName');
const dropZonePdf = document.getElementById('dropZonePdf');
const fileInputPdf = document.getElementById('fileInputPdf');
const fileNamePdf = document.getElementById('fileNamePdf');
const statusEl = document.getElementById('status');
const convertBtn = document.getElementById('convertBtn');
const resetBtn = document.getElementById('resetBtn');
const outputStep = document.getElementById('outputStep');
const htmlOut = document.getElementById('htmlOut');
const previewOut = document.getElementById('previewOut');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const pasteBox = document.getElementById('pasteBox');
const tabUpload = document.getElementById('tabUpload');
const tabPdf = document.getElementById('tabPdf');
const tabPaste = document.getElementById('tabPaste');
const pageUpload = document.getElementById('pageUpload');
const pagePdf = document.getElementById('pagePdf');
const pagePaste = document.getElementById('pagePaste');
const themeToggle = document.getElementById('themeToggle');
const themeLabel = document.getElementById('themeLabel');
function setStatus(msg, cls) {
    statusEl.innerHTML = '<span class="dot"></span><span>' + msg + '</span>';
    statusEl.className = 'status' + (cls ? ' ' + cls : '');
}
const historyComponent = document.getElementById('conversionHistory');
historyComponent.addEventListener('history-error', event => setStatus(event.detail.message, 'err'));
historyComponent.addEventListener('history-load', event => {
    baseFileName = event.detail.name;
    htmlOut.value = event.detail.html;
    previewOut.innerHTML = event.detail.html;
    outputStep.style.display = 'block';
    setStatus('Loaded conversion from ' + event.detail.date + '.', 'ok');
    outputStep.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
const savedTheme = localStorage.getItem('markup-theme') || 'dark';
document.body.setAttribute('data-theme', savedTheme);
themeLabel.textContent = savedTheme === 'dark' ? 'Light mode' : 'Dark mode';
themeToggle.addEventListener('click', () => {
    const current = document.body.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', next);
    themeLabel.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
    localStorage.setItem('markup-theme', next);
});
tabUpload.addEventListener('click', () => switchTab('upload'));
tabPdf.addEventListener('click', () => {
    switchTab('pdf');
    ensurePdfJs().catch(() => { /* surfaced properly on actual convert attempt */ });
});
tabPaste.addEventListener('click', () => switchTab('paste'));
function switchTab(which) {
    activeSource = which;
    tabUpload.classList.toggle('active', which === 'upload');
    tabPdf.classList.toggle('active', which === 'pdf');
    tabPaste.classList.toggle('active', which === 'paste');
    pageUpload.classList.toggle('active', which === 'upload');
    pagePdf.classList.toggle('active', which === 'pdf');
    pagePaste.classList.toggle('active', which === 'paste');
    updateConvertState();
}
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));
dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag');
    if (e.dataTransfer.files.length) handleDocxFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', e => {
    if (e.target.files.length) handleDocxFile(e.target.files[0]);
});
function handleDocxFile(file) {
    if (!file.name.toLowerCase().endsWith('.docx')) {
        setStatus('Please choose a .docx file.', 'err');
        return;
    }
    baseFileName = file.name.replace(/\.docx$/i, '');
    fileName.textContent = file.name;
    setStatus('File ready. Set classes below and click Convert.', 'ok');
    const reader = new FileReader();
    reader.onload = e => {
        docxArrayBuffer = e.target.result;
        updateConvertState();
    };
    reader.readAsArrayBuffer(file);
    fileInput.value = '';
}
dropZonePdf.addEventListener('dragover', e => { e.preventDefault(); dropZonePdf.classList.add('drag'); });
dropZonePdf.addEventListener('dragleave', () => dropZonePdf.classList.remove('drag'));
dropZonePdf.addEventListener('drop', e => {
    e.preventDefault();
    dropZonePdf.classList.remove('drag');
    if (e.dataTransfer.files.length) handlePdfFile(e.dataTransfer.files[0]);
});
fileInputPdf.addEventListener('change', e => {
    if (e.target.files.length) handlePdfFile(e.target.files[0]);
});
function handlePdfFile(file) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
        setStatus('Please choose a .pdf file.', 'err');
        return;
    }
    baseFileName = file.name.replace(/\.pdf$/i, '');
    fileNamePdf.textContent = file.name;
    setStatus('File ready. Set classes below and click Convert.', 'ok');
    const reader = new FileReader();
    reader.onload = e => {
        pdfArrayBuffer = e.target.result;
        updateConvertState();
    };
    reader.readAsArrayBuffer(file);
    fileInputPdf.value = '';
}
pasteBox.addEventListener('paste', () => {
    setTimeout(() => {
        setStatus('Content pasted. Set classes below and click Convert.', 'ok');
        updateConvertState();
    }, 0);
});
pasteBox.addEventListener('input', updateConvertState);
function updateConvertState() {
    if (activeSource === 'upload') {
        convertBtn.disabled = !docxArrayBuffer;
    } else if (activeSource === 'pdf') {
        convertBtn.disabled = !pdfArrayBuffer;
    } else {
        convertBtn.disabled = pasteBox.innerHTML.trim().length === 0;
    }
}
resetBtn.addEventListener('click', () => {
    document.querySelectorAll('.field:not(.struct) input').forEach(i => i.value = '');
});
const structOn = document.getElementById('struct-on');
const structBox = document.getElementById('structBox');
function syncStructBox() { structBox.classList.toggle('off', !structOn.checked); }
structOn.addEventListener('change', syncStructBox);
syncStructBox();
const classesOn = document.getElementById('classes-on');
const classGrid = document.querySelector('.panel > .class-grid');
function syncClassGrid() { classGrid.classList.toggle('off', !classesOn.checked); }
classesOn.addEventListener('change', syncClassGrid);
syncClassGrid();
convertBtn.addEventListener('click', () => {
    if (activeSource === 'upload') {
        convertFromDocx();
    } else if (activeSource === 'pdf') {
        convertFromPdf();
    } else {
        convertFromPaste();
    }
});
function convertFromDocx() {
    if (!docxArrayBuffer) return;
    setStatus('Converting…', '');
    const historySource = { name: baseFileName, source: fileName.textContent };
    const styleMap = [
        "p[style-name='Heading 1'] => h1:fresh",
        "p[style-name='Heading 2'] => h2:fresh",
        "p[style-name='Heading 3'] => h3:fresh",
        "p[style-name='Heading 4'] => h4:fresh",
        "p[style-name='Title'] => h1:fresh"
    ];
    const skipImages = mammoth.images.imgElement(function () {
        return Promise.resolve({});
    });
    mammoth.convertToHtml({ arrayBuffer: docxArrayBuffer.slice(0) }, { styleMap: styleMap, convertImage: skipImages })
        .then(result => {
            finishConvert(result.value, result.messages.length
                ? 'Converted with ' + result.messages.length + ' notice(s) from the converter.'
                : 'Converted successfully.', historySource);
        })
        .catch(err => {
            setStatus('Conversion failed: ' + err.message, 'err');
        });
}
async function convertFromPdf() {
    if (!pdfArrayBuffer) return;
    const historySource = { name: baseFileName, source: fileNamePdf.textContent };
    setStatus('Loading PDF engine…', '');
    try {
        await ensurePdfJs();
    } catch (err) {
        setStatus(err.message, 'err');
        return;
    }
    setStatus('Extracting text from PDF…', '');
    try {
        const pdf = await pdfjsLib.getDocument({ data: pdfArrayBuffer.slice(0) }).promise;
        const allLines = [];
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            const lines = [];
            let currentY = null;
            let currentLine = [];
            textContent.items.forEach(item => {
                const y = Math.round(item.transform[5]);
                if (currentY === null || Math.abs(y - currentY) > 2) {
                    if (currentLine.length) lines.push(currentLine.join(' '));
                    currentLine = [item.str];
                    currentY = y;
                } else {
                    currentLine.push(item.str);
                }
            });
            if (currentLine.length) lines.push(currentLine.join(' '));
            lines.forEach(line => {
                const trimmed = line.replace(/\s+/g, ' ').trim();
                if (trimmed) allLines.push(trimmed);
            });
        }
        const paragraphs = mergeLinesIntoParagraphs(allLines);
        const container = document.createElement('div');
        paragraphs.forEach(text => {
            const p = document.createElement('p');
            p.textContent = text;
            container.appendChild(p);
        });
        finishConvert(
            container.innerHTML,
            'Extracted text from ' + pdf.numPages + ' page(s). PDFs don\'t carry heading styles, so lines that should be headings will need the literal <h1>/<h2> text marker, or adjust them manually after.',
            historySource
        );
    } catch (err) {
        setStatus('PDF extraction failed: ' + err.message, 'err');
    }
}
function mergeLinesIntoParagraphs(lines) {
    const paragraphs = [];
    let current = '';
    lines.forEach(line => {
        current = current ? current + ' ' + line : line;
        if (/[.!?:]["')\]]?$/.test(line)) {
            paragraphs.push(current.trim());
            current = '';
        }
    });
    if (current.trim()) paragraphs.push(current.trim());
    return paragraphs;
}
function convertFromPaste() {
    setStatus('Converting…', '');
    finishConvert(pasteBox.innerHTML, 'Converted successfully.', { name: 'output', source: 'Pasted content' });
}
function finishConvert(rawHtml, statusMsg, historySource) {
    const cleaned = cleanupHtml(rawHtml);
    const classed = applyClasses(cleaned);
    const structured = structOn.checked ? buildAccordionStructure(classed) : classed;
    const wrapped = wrapOutput(structured);
    previewOut.innerHTML = wrapped.innerHTML;
    htmlOut.value = prettyPrint(wrapped, 0);
    outputStep.style.display = 'block';
    if (historyComponent.save(htmlOut.value, historySource)) {
        setStatus(statusMsg, 'ok');
    }
}
function cleanupHtml(html) {
    const container = document.createElement('div');
    container.innerHTML = html;
    removeInstructionParagraphs(container);
    stripImages(container);
    normalizeInlineFormatting(container);
    unwrapStrongTags(container);
    unwrapUnderlineTags(container);
    stripWordCruft(container);
    cleanIdsAndAnchors(container);
    convertLinksToLaravelUrl(container);
    convertSplitLiteralHeadings(container);
    convertLiteralHeadingText(container);
    normalizeLeafDivsToParagraphs(container);
    unwrapParagraphsInListsAndCells(container);
    removeStrayBreaks(container);
    cleanEmptyTableCells(container);
    unwrapEmptyElements(container);
    return container.innerHTML;
}
const INSTRUCTION_PATTERNS = [
    /^page:/i,
    /^page url:/i,
    /^link:/i,
    /^note:\s*$/i,
    /each page must contain exactly one/i,
    /do not use multiple\s*<?h1>?\s*tags/i,
    /follow the (existing|below) structure/i,
    /avoid introducing new or unnecessary heading/i,
    /carefully review the content to ensure/i,
    /maintain the hierarchy exactly/i,
    /^reference image:?$/i
];
function removeInstructionParagraphs(root) {
    root.querySelectorAll('p, div').forEach(el => {
        const text = el.textContent.trim();
        if (!text) return;
        if (INSTRUCTION_PATTERNS.some(re => re.test(text))) {
            el.remove();
        }
    });
}
function cleanIdsAndAnchors(root) {
    root.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    root.querySelectorAll('a[href^="#"]').forEach(a => {
        a.replaceWith(...a.childNodes);
    });
    root.querySelectorAll('a:not([href])').forEach(a => {
        if (a.textContent.trim()) {
            a.replaceWith(...a.childNodes);
        } else {
            a.remove();
        }
    });
}
function convertLinksToLaravelUrl(root) {
    const checkbox = document.getElementById('cls-laravel-links');
    if (checkbox && !checkbox.checked) return;
    root.querySelectorAll('a[href]').forEach(a => {
        let href = a.getAttribute('href');
        if (!href) return;
        href = href.trim();
        let testHref = href;
        if (testHref.startsWith('//')) {
            testHref = 'https:' + testHref;
        } else if (/^www\./i.test(testHref)) {
            testHref = 'https://' + testHref;
        }
        if (/^https?:\/\//i.test(testHref)) {
            let parsed;
            try {
                parsed = new URL(testHref);
            } catch (e) {
                return;
            }
            const path = parsed.pathname + parsed.search + parsed.hash;
            a.setAttribute('href', "{{ url('" + (path || '/') + "') }}");
        } else if (href.startsWith('/')) {
            a.setAttribute('href', "{{ url('" + href + "') }}");
        }
    });
}
function convertSplitLiteralHeadings(root) {
    const paragraphs = Array.from(root.querySelectorAll('p, div'));
    paragraphs.forEach(p => {
        if (!p.isConnected) return;
        const openMatch = p.textContent.trim().match(/^<\s*(h[1-6])\s*>$/i);
        if (!openMatch) return;
        const tag = openMatch[1].toLowerCase();
        let next = p.nextElementSibling;
        while (next && !next.textContent.trim()) next = next.nextElementSibling;
        if (!next) { p.remove(); return; }
        const closeRe = new RegExp('<\\/?\\s*' + tag + '\\s*>', 'gi');
        const headingText = next.textContent.replace(closeRe, '').trim();
        const heading = document.createElement(tag);
        heading.textContent = headingText;
        next.replaceWith(heading);
        p.remove();
        let after = heading.nextElementSibling;
        while (after && !after.textContent.trim()) after = after.nextElementSibling;
        if (after && new RegExp('^<\\/\\s*' + tag + '\\s*>$', 'i').test(after.textContent.trim())) {
            after.remove();
        }
    });
}
function unwrapParagraphsInListsAndCells(root) {
    root.querySelectorAll('li, td, th').forEach(container => {
        const directParagraphs = Array.from(container.children).filter(c => c.tagName === 'P');
        directParagraphs.forEach((p, i) => {
            if (i < directParagraphs.length - 1) {
                p.after(document.createElement('br'));
            }
            p.replaceWith(...p.childNodes);
        });
    });
}
function stripImages(root) {
    root.querySelectorAll('img').forEach(img => img.remove());
}
function normalizeInlineFormatting(root) {
    const map = { b: 'strong', i: 'em' };
    Object.keys(map).forEach(oldTag => {
        root.querySelectorAll(oldTag).forEach(el => {
            const replacement = document.createElement(map[oldTag]);
            if (el.className) replacement.className = el.className;
            while (el.firstChild) replacement.appendChild(el.firstChild);
            el.replaceWith(replacement);
        });
    });
}
function unwrapStrongTags(root) {
    root.querySelectorAll('strong').forEach(el => {
        el.replaceWith(...el.childNodes);
    });
}
function unwrapUnderlineTags(root) {
    root.querySelectorAll('u').forEach(el => {
        el.replaceWith(...el.childNodes);
    });
}
function stripWordCruft(root) {
    root.querySelectorAll('[style]').forEach(el => el.removeAttribute('style'));
    root.querySelectorAll('*').forEach(el => {
        Array.from(el.attributes).forEach(a => {
            if (a.name.startsWith('mso') || a.name.startsWith('o:') || a.name.startsWith('v:') || a.name === 'lang' || a.name === 'align') {
                el.removeAttribute(a.name);
            }
        });
    });
    root.querySelectorAll('meta, style, script, link').forEach(el => el.remove());
    root.querySelectorAll('font').forEach(el => el.replaceWith(...el.childNodes));
    root.querySelectorAll('span').forEach(el => {
        if (!el.className) el.replaceWith(...el.childNodes);
    });
}
function convertLiteralHeadingText(root) {
    const headingPattern = /^\s*<\s*(h[1-6])\s*>([\s\S]*?)<\s*\/\s*\1\s*>\s*$/i;
    const walk = Array.from(root.querySelectorAll('p, h1, h2, h3, h4, h5, h6, div'));
    walk.forEach(el => {
        const text = el.textContent;
        const match = text.match(headingPattern);
        if (match) {
            const tag = match[1].toLowerCase();
            const inner = match[2].trim();
            const heading = document.createElement(tag);
            heading.textContent = inner;
            el.replaceWith(heading);
        }
    });
}
function normalizeLeafDivsToParagraphs(root) {
    const divs = Array.from(root.querySelectorAll('div'));
    divs.forEach(div => {
        const hasBlockChild = Array.from(div.children).some(c => BLOCK_TAGS.has(c.tagName.toLowerCase()));
        if (!hasBlockChild && div.textContent.trim()) {
            const p = document.createElement('p');
            p.innerHTML = div.innerHTML;
            div.replaceWith(p);
        }
    });
}
function removeStrayBreaks(root) {
    root.querySelectorAll('br').forEach(br => {
        const prevIsBr = br.previousSibling && br.previousSibling.nodeType === 1 && br.previousSibling.tagName === 'BR';
        const nextIsBr = br.nextSibling && br.nextSibling.nodeType === 1 && br.nextSibling.tagName === 'BR';
        if (prevIsBr || nextIsBr) {
            br.remove();
            return;
        }
        const noTextBefore = !br.previousSibling || (br.previousSibling.nodeType === 3 && !br.previousSibling.textContent.trim());
        const noTextAfter = !br.nextSibling || (br.nextSibling.nodeType === 3 && !br.nextSibling.textContent.trim());
        if (noTextBefore && noTextAfter) {
            br.remove();
        } else {
            br.replaceWith(' ');
        }
    });
}
function cleanEmptyTableCells(root) {
    root.querySelectorAll('table').forEach(table => {
        table.querySelectorAll('tr').forEach(tr => {
            Array.from(tr.querySelectorAll('td, th')).forEach(cell => {
                const hasMeaningfulChild = cell.querySelectorAll('img, a, input, select, textarea').length > 0;
                const isEmpty = !cell.textContent.trim() && !hasMeaningfulChild;
                const isMerged = cell.hasAttribute('colspan') || cell.hasAttribute('rowspan');
                if (isEmpty && !isMerged) {
                    cell.remove();
                }
            });
            if (tr.querySelectorAll('td, th').length === 0) {
                tr.remove();
            }
        });
        if (table.querySelectorAll('tr').length === 0) {
            table.remove();
        }
    });
}
function unwrapEmptyElements(root) {
    let changed = true;
    while (changed) {
        changed = false;
        root.querySelectorAll('p, span, div, h1, h2, h3, h4, h5, h6, li').forEach(el => {
            if (!el.textContent.trim() && el.children.length === 0) {
                el.remove();
                changed = true;
            }
        });
    }
}
function applyClasses(html) {
    if (!classesOn.checked) return html;

    const map = {
        h1: document.getElementById('cls-h1').value.trim(),
        h2: document.getElementById('cls-h2').value.trim(),
        h3: document.getElementById('cls-h3').value.trim(),
        p: document.getElementById('cls-p').value.trim(),
        ul: document.getElementById('cls-ul').value.trim(),
        ol: document.getElementById('cls-ol').value.trim(),
        li: document.getElementById('cls-li').value.trim(),
        a: document.getElementById('cls-a').value.trim(),
        table: document.getElementById('cls-table').value.trim()
    };
    const container = document.createElement('div');
    container.innerHTML = html;
    Object.keys(map).forEach(tag => {
        if (!map[tag]) return;
        container.querySelectorAll(tag).forEach(el => {
            addClasses(el, map[tag]);
        });
    });

    return container.innerHTML;
}
function addClasses(el, classStr) {
    (classStr || '').split(/\s+/).filter(Boolean).forEach(c => el.classList.add(c));
}
function stVal(id) {
    return document.getElementById(id).value.trim();
}
function makeEl(tag, classStr) {
    const el = document.createElement(tag);
    addClasses(el, classStr);
    return el;
}
function toStrong(el) {
    const s = document.createElement('strong');
    s.textContent = el.textContent.replace(/\s+/g, ' ').trim();
    el.replaceWith(s);
    return s;
}
function flattenTopLevel(root) {
    // Unwrap plain wrapper divs (e.g. from pasted Google Docs) so headings sit at the top level
    let changed = true;
    while (changed) {
        changed = false;
        Array.from(root.children).forEach(el => {
            if (el.tagName === 'DIV' && Array.from(el.children).some(c => BLOCK_TAGS.has(c.tagName.toLowerCase()))) {
                el.replaceWith(...el.childNodes);
                changed = true;
            }
        });
    }
}
function buildAccordionStructure(html) {
    const src = document.createElement('div');
    src.innerHTML = html;
    flattenTopLevel(src);
    src.querySelectorAll('h4, h5, h6').forEach(toStrong);
    const nodes = Array.from(src.childNodes).filter(n => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim()));
    const out = document.createElement('div');
    const firstH2 = nodes.findIndex(n => n.nodeType === 1 && n.tagName === 'H2');
    const introNodes = firstH2 === -1 ? nodes : nodes.slice(0, firstH2);
    const rest = firstH2 === -1 ? [] : nodes.slice(firstH2);
    if (introNodes.length) {
        const header = makeEl('div', stVal('st-header'));
        introNodes.forEach(n => {
            header.appendChild(n);
            if (n.nodeType === 1 && n.tagName === 'H1') {
                addClasses(n, stVal('st-h1'));
                if (stVal('st-hr')) header.appendChild(makeEl('hr', stVal('st-hr')));
            }
        });
        out.appendChild(header);
    }
    if (rest.length) {
        const ul = makeEl('ul', stVal('st-ul'));
        let panel = null;
        let isFaq = false;
        let count = 0;
        rest.forEach(n => {
            if (n.nodeType === 1 && n.tagName === 'H2') {
                const li = document.createElement('li');
                const toggle = makeEl('div', stVal('st-toggle'));
                addClasses(n, count === 0 ? stVal('st-h2-first') : stVal('st-h2'));
                toggle.appendChild(n);
                panel = makeEl('div', stVal('st-panel'));
                li.appendChild(toggle);
                li.appendChild(panel);
                ul.appendChild(li);
                isFaq = /faq|frequently asked/i.test(n.textContent);
                count++;
                return;
            }
            panel.appendChild(n);
            if (isFaq && n.nodeType === 1) {
                const text = n.textContent.trim();
                if (n.tagName === 'H3' || (n.tagName === 'P' && /\?$/.test(text) && text.length < 160 && !/^ans/i.test(text))) {
                    toStrong(n);
                }
            }
        });
        // Drop accordion items whose panel ended up empty
        ul.querySelectorAll(':scope > li').forEach(li => {
            const p = li.children[1];
            if (p && !p.textContent.trim()) p.remove();
        });
        out.appendChild(ul);
    }
    return out.innerHTML;
}
function wrapOutput(html) {
    let wrapperClass = classesOn.checked ? document.getElementById('cls-wrapper').value.trim() : '';
    if (!wrapperClass && structOn.checked) wrapperClass = stVal('st-wrapper');
    const wrapper = document.createElement('div');
    if (wrapperClass) wrapper.className = wrapperClass;
    wrapper.innerHTML = html;
    return wrapper;
}
const BLOCK_TAGS = new Set([
    'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
    'section', 'article', 'header', 'footer', 'blockquote', 'figure'
]);
const VOID_TAGS = new Set(['br', 'img', 'hr', 'input', 'meta', 'link']);
const INDENT = '   ';
function prettyPrint(node, depth) {
    if (node.nodeType === 3) {
        return node.textContent.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const attrs = Array.from(node.attributes)
        .map(a => ` ${a.name}="${a.value}"`)
        .join('');

    if (VOID_TAGS.has(tag)) {
        return `<${tag}${attrs}>`;
    }
    const children = Array.from(node.childNodes).filter(c => {
        if (c.nodeType === 3) return c.textContent.trim().length > 0;
        return c.nodeType === 1;
    });
    const hasBlockChild = children.some(c => c.nodeType === 1 && BLOCK_TAGS.has(c.tagName.toLowerCase()));
    if (BLOCK_TAGS.has(tag) && hasBlockChild) {
        const indent = INDENT.repeat(depth);
        const childIndent = INDENT.repeat(depth + 1);
        if (children.length === 0) {
            return `${indent}<${tag}${attrs}></${tag}>`;
        }
        const inner = children
            .map(c => (c.nodeType === 1 && !VOID_TAGS.has(c.tagName.toLowerCase()))
                ? prettyPrint(c, depth + 1)
                : childIndent + prettyPrint(c, depth + 1).trim())
            .join('\n');
        return `${indent}<${tag}${attrs}>\n${inner}\n${indent}</${tag}>`;
    }
    const indent = INDENT.repeat(depth);
    const inner = children.map(c => prettyPrint(c, depth)).join('').replace(/\s+/g, ' ').trim();
    return `${indent}<${tag}${attrs}>${inner}</${tag}>`;
}

copyBtn.addEventListener('click', () => {
    htmlOut.select();
    navigator.clipboard.writeText(htmlOut.value).then(() => {
        const original = copyBtn.textContent;
        copyBtn.textContent = 'Copied';
        setTimeout(() => copyBtn.textContent = original, 1500);
    });
});
downloadBtn.addEventListener('click', () => {
    const blob = new Blob([htmlOut.value], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = baseFileName + '.html';
    a.click();
    URL.revokeObjectURL(url);
});