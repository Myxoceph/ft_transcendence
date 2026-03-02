import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, 'migrations');

db.exec(`
CREATE TABLE IF NOT EXISTS migrations (
	id TEXT PRIMARY KEY,
	applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

const applied = new Set(
	db
		.prepare('SELECT id FROM migrations')
		.all()
		.map((m) => m.id)
);

const files = fs.readdirSync(migrationsDir).sort();

for (const file of files) {
	if (applied.has(file)) continue;

	const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');

	console.log('Applying migration:', file);
	db.exec(sql);

	db.prepare('INSERT INTO migrations (id) VALUES (?)').run(file);
}

// Reset all users to offline on every startup.
// Prevents stale 'online' status after server restarts/crashes.
db.prepare("UPDATE users SET status = 'offline'").run();
