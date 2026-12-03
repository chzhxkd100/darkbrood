const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');

const globalJs = fs.readFileSync(path.join(__dirname, '../public/js/global.js'), 'utf8');
const helperEnd = globalJs.indexOf("document.addEventListener('DOMContentLoaded'");
const helperSource = globalJs.slice(0, helperEnd);

function createFormatterContext(documentMock) {
    const context = {
        window: {},
        document: documentMock || { querySelectorAll: () => [] }
    };
    vm.runInNewContext(helperSource, context);
    return context.window;
}

test('reinitPageContents formats only text containers and never corrupts diary image markup', () => {
    const queriedSelectors = [];
    const formattedEls = [];
    const postBodies = [];

    const textEl = {
        innerHTML: '다이어리 본문 https://youtu.be/dQw4w9WgXcQ',
        dataset: {}
    };
    const bodyEl = {
        classes: new Set(),
        classList: {
            toggle(name, force) {
                if (force) bodyEl.classes.add(name);
                else bodyEl.classes.delete(name);
            }
        },
        querySelector(sel) {
            return sel.includes('.youtube-embed') ? {} : null;
        }
    };
    postBodies.push(bodyEl);

    const win = createFormatterContext({
        querySelectorAll(selector) {
            queriedSelectors.push(selector);
            if (selector.includes('.post-text-content')) {
                formattedEls.push(textEl);
                return [textEl];
            }
            if (selector === '.post-body') {
                return postBodies;
            }
            return [];
        }
    });

    win.reinitPageContents();

    const textSelector = queriedSelectors.find(s => s.includes('.post-text-content'));
    assert.ok(textSelector, 'should query .post-text-content');
    assert.ok(!textSelector.includes('.diary-post-content'), 'must not format .diary-post-content wrapper');
    assert.equal(textEl.dataset.formatted, 'true');
    assert.match(textEl.innerHTML, /class="media-embed-block youtube-embed-wrapper"/);
    assert.ok(bodyEl.classes.has('has-embed'), 'should add has-embed class to .post-body containing embeds');
});

test('formatLinksAndEmbeds wraps YouTube embeds cleanly without phantom blank lines', () => {
    const win = createFormatterContext();
    const input = '첫 번째 줄\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\n두 번째 줄';
    const output = win.formatLinksAndEmbeds(win.escapeHTML(input));

    assert.ok(!output.includes('\n<div class="media-embed-block'), 'should absorb single newline before block embed');
    assert.ok(!output.includes('</div>\n두 번째 줄'), 'should absorb single newline after block embed');
    assert.match(output, /src="https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ"/);
    assert.match(output, /class="media-embed-link">\[YouTube 링크\]<\/a><\/div>/);

    // Double newlines should still preserve one intentional blank line
    const spaced = win.formatLinksAndEmbeds(win.escapeHTML('문단1\n\nhttps://youtu.be/dQw4w9WgXcQ\n\n문단2'));
    assert.ok(spaced.startsWith('문단1\n<div class="media-embed-block'));
    assert.ok(spaced.endsWith('</div>\n문단2'));
});

test('SSR templates render .post-text-content with zero leading or trailing template indentation', () => {
    const viewsDir = path.join(__dirname, '../views');
    const sharedLocals = {
        isAdmin: false,
        user: null,
        anonId: 'TEST1',
        path: '/community',
        usersMap: {},
        currentPage: 1,
        totalPages: 1,
        authorFilter: null,
        searchQuery: null,
        searchType: 'all',
        locals: {}
    };

    const samplePost = {
        id: 'p1',
        title: '테스트',
        content: '첫째 줄\n둘째 줄',
        imageUrl: 'https://storage.googleapis.com/bucket/uploads/pic.png',
        imageUrls: ['https://storage.googleapis.com/bucket/uploads/pic.png'],
        authorIp: 'TEST1',
        createdAt: 1780000000000,
        comments: []
    };

    const communityHtml = ejs.render(
        fs.readFileSync(path.join(viewsDir, 'community.ejs'), 'utf8'),
        { ...sharedLocals, posts: [samplePost] },
        { filename: path.join(viewsDir, 'community.ejs') }
    );
    assert.ok(communityHtml.includes('<div class="post-text-content">첫째 줄\n둘째 줄</div>'));

    const diaryHtml = ejs.render(
        fs.readFileSync(path.join(viewsDir, 'diary.ejs'), 'utf8'),
        { ...sharedLocals, path: '/diary', posts: [samplePost] },
        { filename: path.join(viewsDir, 'diary.ejs') }
    );
    assert.ok(diaryHtml.includes('<div class="post-text-content">첫째 줄\n둘째 줄</div>'));

    const noticeHtml = ejs.render(
        fs.readFileSync(path.join(viewsDir, 'notice.ejs'), 'utf8'),
        { ...sharedLocals, path: '/notice', notices: [samplePost] },
        { filename: path.join(viewsDir, 'notice.ejs') }
    );
    assert.ok(noticeHtml.includes('<div class="post-text-content">첫째 줄\n둘째 줄</div>'));
});

test('chat links are never double-formatted on reinitPageContents and PJAX nav updates exclude chat links', () => {
    const win = createFormatterContext();
    const rawUrl = 'https://reanime.to/watch/even-the-student-council-has-its-holes-6ayeba?ep=1&lang=sub';
    const formattedOnce = win.formatLinksAndEmbeds(win.escapeHTML(rawUrl));

    assert.equal(
        formattedOnce,
        '<a href="https://reanime.to/watch/even-the-student-council-has-its-holes-6ayeba?ep=1&amp;lang=sub" target="_blank" style="color: var(--accent-color); text-decoration: underline;">https://reanime.to/watch/even-the-student-council-has-its-holes-6ayeba?ep=1&amp;lang=sub</a>'
    );

    // Quoted URL must not swallow trailing &quot;
    const quoted = win.formatLinksAndEmbeds(win.escapeHTML(`"${rawUrl}"`));
    assert.ok(quoted.startsWith('&quot;<a href="https://reanime.to/'));
    assert.ok(quoted.endsWith('</a>&quot;'));

    // Even if a chat message lacks dataset.formatted, existing <a> child prevents double-formatting
    const chatEl = {
        innerHTML: formattedOnce,
        dataset: {},
        querySelector(sel) {
            return sel.includes('a') ? {} : null;
        }
    };
    const scopedWin = createFormatterContext({
        querySelectorAll(sel) {
            if (sel.includes('.chat-msg-content')) return [chatEl];
            return [];
        }
    });
    scopedWin.reinitPageContents();
    assert.equal(chatEl.innerHTML, formattedOnce, 'must not corrupt already-rendered chat link');
    assert.equal(chatEl.dataset.formatted, 'true');

    // Verify source sets data-formatted="true" on chat messages and restricts PJAX nav active styling to .nav-categories
    assert.ok(!globalJs.includes('<div class="chat-msg-content">${'), 'all dynamic chat messages must include data-formatted="true"');
    assert.ok(globalJs.includes("document.querySelectorAll('#navigationMenu .nav-categories a')"), 'PJAX nav styling must not touch .chat-widget links');
    assert.ok(globalJs.includes('window.reinitPageContents(mainContent)'), 'PJAX must only reinit mainContent');
});

