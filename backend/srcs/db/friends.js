import { db } from './index.js';

export function sendFriendRequest(userId, friendId) {
	const stmt = db.prepare(`
		INSERT INTO friendships (requester_id, addressee_id, status)
		VALUES (?, ?, 'pending')
	`);
	return stmt.run(userId, friendId);
}

export function acceptFriendRequest(userId, friendId) {
	const stmt = db.prepare(`
		UPDATE friendships
		SET status = 'accepted', updated_at = CURRENT_TIMESTAMP
		WHERE requester_id = ? AND addressee_id = ?
	`);
	return stmt.run(friendId, userId);
}

export function rejectFriendRequest(userId, friendId) {
	const stmt = db.prepare(`
		DELETE FROM friendships
		WHERE requester_id = ? AND addressee_id = ?
	`);
	return stmt.run(friendId, userId);
}

export function removeFriend(userId, friendId) {
	const stmt = db.prepare(`
		DELETE FROM friendships
		WHERE (requester_id = ? AND addressee_id = ?)
		   OR (requester_id = ? AND addressee_id = ?)
	`);
	return stmt.run(userId, friendId, friendId, userId);
}

export function blockUser(userId, blockedUserId) {
	const insertStmt = db.prepare(`
		INSERT INTO blocked_users (user_id, blocked_user_id)
		VALUES (?, ?)
	`);

	const deleteStmt = db.prepare(`
		DELETE FROM friendships
		WHERE (requester_id = ? AND addressee_id = ?)
		   OR (requester_id = ? AND addressee_id = ?)
	`);

	insertStmt.run(userId, blockedUserId);
	deleteStmt.run(userId, blockedUserId, blockedUserId, userId);
}

export function unblockUser(userId, blockedUserId) {
	const stmt = db.prepare(`
		DELETE FROM blocked_users
		WHERE user_id = ? AND blocked_user_id = ?
	`);
	return stmt.run(userId, blockedUserId);
}

export function getFriendsList(userId) {
	return db
		.prepare(
			`
		SELECT 
			u.id,
			u.username,
			u.avatar_url,
			u.status,
			f.created_at as friends_since
		FROM friendships f
		JOIN users u ON (
			CASE 
				WHEN f.requester_id = ? THEN f.addressee_id = u.id
				ELSE f.requester_id = u.id
			END
		)
		WHERE (f.requester_id = ? OR f.addressee_id = ?)
		  AND f.status = 'accepted'
		ORDER BY u.username ASC
	`
		)
		.all(userId, userId, userId);
}

export function getPendingRequests(userId) {
	return db
		.prepare(
			`
		SELECT 
			u.id,
			u.username,
			u.avatar_url,
			u.status,
			f.created_at as requested_at
		FROM friendships f
		JOIN users u ON f.requester_id = u.id
		WHERE f.addressee_id = ? AND f.status = 'pending'
		ORDER BY f.created_at DESC
	`
		)
		.all(userId);
}

export function getSentRequests(userId) {
	return db
		.prepare(
			`
		SELECT 
			u.id,
			u.username,
			u.avatar_url,
			u.status,
			f.created_at as requested_at
		FROM friendships f
		JOIN users u ON f.addressee_id = u.id
		WHERE f.requester_id = ? AND f.status = 'pending'
		ORDER BY f.created_at DESC
	`
		)
		.all(userId);
}

export function checkFriendshipStatus(userId, friendId) {
	const result = db
		.prepare(
			`
		SELECT status
		FROM friendships
		WHERE (requester_id = ? AND addressee_id = ?)
		   OR (requester_id = ? AND addressee_id = ?)
	`
		)
		.get(userId, friendId, friendId, userId);

	if (!result) return 'none';
	return result.status;
}

export function getFriendshipDetails(userId, friendId) {
	const blockedByMe = db
		.prepare('SELECT 1 FROM blocked_users WHERE user_id = ? AND blocked_user_id = ?')
		.get(userId, friendId);
	if (blockedByMe) return { status: 'blocked_by_me' };

	const blockedByThem = db
		.prepare('SELECT 1 FROM blocked_users WHERE user_id = ? AND blocked_user_id = ?')
		.get(friendId, userId);
	if (blockedByThem) return { status: 'blocked_by_them' };

	const row = db
		.prepare(
			`
		SELECT requester_id, addressee_id, status
		FROM friendships
		WHERE (requester_id = ? AND addressee_id = ?)
		   OR (requester_id = ? AND addressee_id = ?)
	`
		)
		.get(userId, friendId, friendId, userId);

	if (!row) return { status: 'none' };
	if (row.status === 'accepted') return { status: 'friends' };
	if (row.status === 'pending') {
		if (row.requester_id === userId) return { status: 'request_sent' };
		return { status: 'request_received' };
	}
	return { status: 'none' };
}

export function removeFriendOrRequest(userId, friendId) {
	const stmt = db.prepare(`
		DELETE FROM friendships
		WHERE (requester_id = ? AND addressee_id = ?)
		   OR (requester_id = ? AND addressee_id = ?)
	`);
	return stmt.run(userId, friendId, friendId, userId);
}

export function getOnlineFriends(userId) {
	return db
		.prepare(
			`
		SELECT 
			u.id,
			u.username,
			u.avatar_url,
			u.status
		FROM friendships f
		JOIN users u ON (
			CASE 
				WHEN f.requester_id = ? THEN f.addressee_id = u.id
				ELSE f.requester_id = u.id
			END
		)
		WHERE (f.requester_id = ? OR f.addressee_id = ?)
		  AND f.status = 'accepted'
		  AND u.status = 'online'
		ORDER BY u.username ASC
	`
		)
		.all(userId, userId, userId);
}

export function isBlocked(userId, otherUserId) {
	const result = db
		.prepare(
			`
		SELECT COUNT(*) as count
		FROM blocked_users
		WHERE (user_id = ? AND blocked_user_id = ?)
		   OR (user_id = ? AND blocked_user_id = ?)
	`
		)
		.get(userId, otherUserId, otherUserId, userId);

	return result.count > 0;
}

export function getBlockedUsers(userId) {
	return db
		.prepare(
			`
		SELECT 
			u.id,
			u.username,
			u.avatar_url,
			b.created_at as blocked_at
		FROM blocked_users b
		JOIN users u ON b.blocked_user_id = u.id
		WHERE b.user_id = ?
		ORDER BY b.created_at DESC
	`
		)
		.all(userId);
}
