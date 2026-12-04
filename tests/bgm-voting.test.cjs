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

test('applyTrackVote tracks separate upvotes and downvotes through toggle, switch, and multi-voter updates', () => {
    let state = applyTrackVote({}, 'user_1', 1);
    assert.equal(state.upvotes, 1);
    assert.equal(state.downvotes, 0);
    assert.equal(state.score, 1);
    assert.equal(state.userVote, 1);

    // Clicking upvote again toggles vote off
    state = applyTrackVote(state.votes, 'user_1', 1);
    assert.equal(state.upvotes, 0);
    assert.equal(state.downvotes, 0);
    assert.equal(state.score, 0);
    assert.equal(state.userVote, 0);

    // Multiple voters accumulate separately: 3 upvotes, 2 downvotes (net +1, but both counts preserved!)
    state = applyTrackVote(state.votes, 'user_1', 1);
    state = applyTrackVote(state.votes, 'user_2', 1);
    state = applyTrackVote(state.votes, 'anon_A1', 1);
    state = applyTrackVote(state.votes, 'anon_B1', -1);
    state = applyTrackVote(state.votes, 'anon_B2', -1);
    assert.equal(state.upvotes, 3);
    assert.equal(state.downvotes, 2);
    assert.equal(state.score, 1);

    // Switching user_1 from +1 to -1 decreases upvotes (3 -> 2) and increases downvotes (2 -> 3)
    state = applyTrackVote(state.votes, 'user_1', -1);
    assert.equal(state.upvotes, 2);
    assert.equal(state.downvotes, 3);
    assert.equal(state.score, -1);
    assert.equal(state.userVote, -1);

    // Summary reflects both counts and each voter's own vote
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'user_1'), { upvotes: 2, downvotes: 3, score: -1, userVote: -1 });
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'anon_A1'), { upvotes: 2, downvotes: 3, score: -1, userVote: 1 });
    assert.deepEqual(getTrackVoteSummary({ votes: state.votes }, 'anon_OTHER'), { upvotes: 2, downvotes: 3, score: -1, userVote: 0 });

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

test('playlist.ejs renders 점수 header and separate upvote/downvote count buttons', () => {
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
                { id: 't1', title: 'Mixed Track', artist: 'A', uploaderName: 'U1', createdAt: 1780000000000, upvotes: 4, downvotes: 2, score: 2, userVote: 1 },
                { id: 't2', title: 'Bad Track', artist: '', uploaderName: 'U2', createdAt: 1780000000000, upvotes: 0, downvotes: 3, score: -3, userVote: -1 },
                { id: 't3', title: 'Neutral Track', artist: '', uploaderName: 'U3', createdAt: 1780000000000, upvotes: 0, downvotes: 0, score: 0, userVote: 0 }
            ]
        },
        { filename: path.join(viewsDir, 'playlist.ejs') }
    );

    assert.ok(html.includes('>점수</th>'), 'should render 점수 column header');
    assert.ok(html.includes('<span class="bgm-vote-count upvote-count has-votes">4</span>'));
    assert.ok(html.includes('<span class="bgm-vote-count downvote-count has-votes">2</span>'));
    assert.ok(html.includes('<span class="bgm-vote-count downvote-count has-votes">3</span>'));
    assert.ok(html.includes('bgm-vote-btn upvote active'));
    assert.ok(html.includes('bgm-vote-btn downvote active'));
    assert.ok(html.includes('title="+1"'));
    assert.ok(html.includes('title="-1"'));
    assert.ok(html.includes("window.voteBgmTrack('t1', 1, event)"));
    assert.ok(html.includes("window.voteBgmTrack('t2', -1, event)"));
});
