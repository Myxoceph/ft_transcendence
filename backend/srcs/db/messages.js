import { db } from './index.js';

export function createMessage({ senderId, recipientId, content }) {
	const stmt = db.prepare(`
		INSERT INTO messages (sender_id, recipient_id, content)
		VALUES (?, ?, ?)
	`);
	return stmt.run(senderId, recipientId, content);
}

export function getMessagesBetweenUsers(userId1, userId2, limit = 50, offset = 0) {
	return db
		.prepare(
			`
		SELECT 
			m.id,
			m.sender_id,
			m.recipient_id,
			m.content,
			m.created_at,
			m.read,
			s.username as sender_username,
			s.avatar_url as sender_avatar
		FROM messages m
		JOIN users s ON m.sender_id = s.id
		WHERE (m.sender_id = ? AND m.recipient_id = ?)
		   OR (m.sender_id = ? AND m.recipient_id = ?)
		ORDER BY m.created_at DESC
		LIMIT ? OFFSET ?
	`
		)
		.all(userId1, userId2, userId2, userId1, limit, offset);
}

export function markMessageAsRead(messageId, userId) {
	return db
		.prepare(
			`
		UPDATE messages
		SET read = 1
		WHERE id = ? AND recipient_id = ?
	`
		)
		.run(messageId, userId);
}

export function markConversationAsRead(userId, otherUserId) {
	return db
		.prepare(
			`
		UPDATE messages
		SET read = 1
		WHERE recipient_id = ? AND sender_id = ? AND read = 0
	`
		)
		.run(userId, otherUserId);
}

export function getUnreadCount(userId) {
	return db
		.prepare(
			`
		SELECT COUNT(*) as count
		FROM messages
		WHERE recipient_id = ? AND read = 0
	`
		)
		.get(userId);
}

export function getConversations(userId) {
	return db
		.prepare(
			`
		WITH UserMessages AS (
			SELECT 
				id,
				sender_id,
				recipient_id,
				content,
				created_at,
				read,
				CASE 
					WHEN sender_id = @userId THEN recipient_id
					ELSE sender_id
				END as contact_id
			FROM messages
			WHERE sender_id = @userId OR recipient_id = @userId
		),
		ConversationStats AS (
			SELECT 
				contact_id,
				COUNT(CASE WHEN recipient_id = @userId AND read = 0 THEN 1 END) as unread_count,
				MAX(created_at) as last_message_at
			FROM UserMessages
			GROUP BY contact_id
		),
		LastMessages AS (
			SELECT 
				contact_id,
				content as last_message,
				created_at
			FROM (
				SELECT 
					contact_id,
					content,
					created_at,
					ROW_NUMBER() OVER(PARTITION BY contact_id ORDER BY created_at DESC) as rn
				FROM UserMessages
			)
			WHERE rn = 1
		)
		SELECT 
			cs.contact_id as user_id,
			u.username,
			u.avatar_url,
			u.status,
			lm.last_message,
			cs.last_message_at,
			cs.unread_count
		FROM ConversationStats cs
		JOIN LastMessages lm ON cs.contact_id = lm.contact_id
		JOIN users u ON u.id = cs.contact_id
		ORDER BY cs.last_message_at DESC;
	`
		)
		.all({ userId: userId });
}
