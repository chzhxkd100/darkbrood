function getVoterKey(session) {
    if (session && session.user && session.user.id) {
        return 'user_' + String(session.user.id).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    if (session && session.isAdmin) {
        return 'admin';
    }
    if (session && session.anonId) {
        return 'anon_' + String(session.anonId).replace(/[^a-zA-Z0-9_-]/g, '');
    }
    return 'anon_unknown';
}

function sanitizeVotesMap(rawVotes) {
    const clean = {};
    if (!rawVotes || typeof rawVotes !== 'object' || Array.isArray(rawVotes)) {
        return clean;
    }
    for (const [key, val] of Object.entries(rawVotes)) {
        if (val === 1 || val === -1) {
            clean[key] = val;
        }
    }
    return clean;
}

function getTrackVoteSummary(trackData, voterKey) {
    const votes = sanitizeVotesMap(trackData && trackData.votes);
    let upvotes = 0;
    let downvotes = 0;
    for (const val of Object.values(votes)) {
        if (val === 1) upvotes += 1;
        else if (val === -1) downvotes += 1;
    }
    const score = upvotes - downvotes;
    const userVote = (voterKey && (votes[voterKey] === 1 || votes[voterKey] === -1)) ? votes[voterKey] : 0;
    return { upvotes, downvotes, score, userVote };
}

function applyTrackVote(rawVotes, voterKey, requestedVote) {
    const numericVote = Number(requestedVote);
    if (numericVote !== 1 && numericVote !== -1) {
        throw new Error('Invalid vote value');
    }
    const votes = sanitizeVotesMap(rawVotes);
    if (votes[voterKey] === numericVote) {
        delete votes[voterKey];
    } else {
        votes[voterKey] = numericVote;
    }
    const { upvotes, downvotes, score, userVote } = getTrackVoteSummary({ votes }, voterKey);
    return { votes, upvotes, downvotes, score, userVote };
}

function formatTrackScore(score) {
    const num = Number(score) || 0;
    if (num > 0) return `+${num}`;
    return `${num}`;
}

module.exports = {
    getVoterKey,
    sanitizeVotesMap,
    getTrackVoteSummary,
    applyTrackVote,
    formatTrackScore
};
