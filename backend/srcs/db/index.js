import Database from 'better-sqlite3';
import { config } from 'dotenv';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '../../.env') });

const dbPath = process.env.DB_PATH
	? resolve(join(__dirname, '../..'), process.env.DB_PATH)
	: join(__dirname, 'transcendence.sqlite');

export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
