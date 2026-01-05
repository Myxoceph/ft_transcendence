import { db } from './index.js';
import fs from 'fs';

const schema = fs.readFileSync('./srcs/db/schema.sql', 'utf8');
db.exec(schema);
