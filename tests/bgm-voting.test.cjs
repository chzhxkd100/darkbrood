const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const {
    getVoterKey,
    getTrackVoteSummary,
    applyTrackVote,
    formatTrackScore
} = require('../src/bgmVotes');

test('getVoterKey distinguishes logged-in users, admin, and anonymous sessions', () => {
    assert.equal(getVoterKey({ user: { id: 'abc123' }, anonId: 'ZZZZZ' }), 'user_abc123');
    assert.equal(getVoterKey({ isAdmin: true, anonId: 'ZZZZZ' }), 'admin');
    assert.equal(getVoterKey({ anonId: 'AB12C' }), 'anon_AB12C');
    assert.equal(getVoterKey({}), 'anon_unknown');
});

test('applyTrackVote supports upvote, downvote, toggle off, switching, and multi-voter totals', () => {
    let state = applyTrackVote({}, 'user_1', 1);
    assert.equal(state.score, 1);
    assert.equal(state.userVote, 1);

    // Clicking upvote again toggles vote off
    state = applyTrackVote(state.votes, 'user_1', 1);
    assert.equal(state.score, 0);
    assert.equal(state.userVote, 0);

    // Multiple voters accumulate to +3
    state = applyTrackVote(state.votes, 'user_1', 1);
    state = applyTrackVote(state.votes, 'user_2', 1);
    state = applyTrackVote(state.votes, 'anon_A1', 1);
    assert.equal(state.score, 3);
    assert.equal(formatTrackScore(state.score), '+3');

    // Switching user_1 from +1 to -1 drops total from +3 to +1
    state = applyTrackVote(state.votes, 'user_1', -1);
    assert.equal(state.score, 1);
    assert.equal(state.userVote, -1);

    // More downvotes bring score negative (-1)
    state = applyTrackVote(state.votes, 'user_2', -1);
    assert.equal(state.score, -1);
    assert.equal(formatTrackScore(state.score), '-1');

    // Summary reflects each voter's own vote
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'user_1'), { score: -1, userVote: -1 });
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'anon_A1'), { score: -1, userVote: 1 });
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'anon_OTHER'), { score: -1, userVote: 0 });

    assert.throws(() => applyTrackVote({}, 'user_1', 2), /Invalid vote value/);
    assert.throws(() => applyTrackVote({}, 'user_1', 0), /Invalid vote value/);
});

test('formatTrackScore formats positive, negative, and zero scores cleanly', () => {
    assert.equal(formatTrackScore(3), '+3');
    assert.equal(formatTrackScore(1), '+1');
    assert.equal(formatTrackScore(0), '0');
    assert.equal(formatTrackScore(-1), '-1');
    assert.equal(formatTrackScore(-5), '-5');
});

test('playlist.ejs renders 점수 header and upvote/downvote score controls', () => {
    const viewsDir = path.join(__dirname, '../views');
    const html = ejs.render(
        fs.readFileSync(path.join(viewsDir, 'playlist.ejs'), 'utf8'),
        {
            isAdmin: false,
            user: null,
            anonId: 'TEST1',
            path: '/playlist',
            usersMap: {},
            locals: {},
            formatTrackScore,
            tracks: [
                { id: 't1', title: 'Good Track', artist: 'A', uploaderName: 'U1', createdAt: 1780000000000, score: 3, userVote: 1 },
                { id: 't2', title: 'Bad Track', artist: '', uploaderName: 'U2', createdAt: 1780000000000, score: -1, userVote: -1 },
                { id: 't3', title: 'Neutral Track', artist: '', uploaderName: 'U3', createdAt: 1780000000000, score: 0, userVote: 0 }
            ]
        },
        { filename: path.join(viewsDir, 'playlist.ejs') }
    );

    assert.ok(html.includes('>점수</th>'), 'should render 점수 column header');
    assert.ok(html.includes('<span class="bgm-score-value positive">+3</span>'));
    assert.ok(html.includes('<span class="bgm-score-value negative">-1</span>'));
    assert.ok(html.includes('<span class="bgm-score-value neutral">0</span>'));
    assert.ok(html.includes('bgm-vote-btn upvote active'));
    assert.ok(html.includes('bgm-vote-btn downvote active'));
    assert.ok(html.includes('title="+1"'));
    assert.ok(html.includes('title="-1"'));
    assert.ok(html.includes("window.voteBgmTrack('t1', 1, event)"));
    assert.ok(html.includes("window.voteBgmTrack('t2', -1, event)"));
});
