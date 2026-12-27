import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
export function openDB(filename='commerce.sqlite'){
  const db=new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  return db;
}
export const hashToken=s=>createHash('sha256').update(s).digest('hex');
export function passwordHash(password){
  if(typeof password!=='string'||password.length<12||password.length>128) throw Error('密碼必須為 12–128 字元');
  const salt=randomBytes(16).toString('hex');
  return salt+':'+scryptSync(password,salt,64).toString('hex');
}
export function verifyPassword(password,stored){
  try{if(typeof password!=='string'||password.length>128)return false; const [salt,hash]=stored.split(':');return timingSafeEqual(Buffer.from(hash,'hex'),scryptSync(password,salt,64));}catch{return false;}
}
export function createStore(db,{slug,name,currency,email,password}){
  if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug))throw Error('店鋪識別碼只可使用小寫英數及連字號');
  if(!['HKD','USD','SGD','TWD','GBP','EUR','JPY'].includes(currency))throw Error('不支援貨幣');
  if(typeof name!=='string'||!name.trim()||name.length>100||!/^\S+@\S+\.\S+$/.test(email))throw Error('店鋪名稱或電郵不正確');
  const hash=passwordHash(password);
  db.exec('BEGIN IMMEDIATE');
  try{const {lastInsertRowid:id}=db.prepare('INSERT INTO stores(slug,name,currency) VALUES(?,?,?)').run(slug,name.trim(),currency);
    db.prepare('INSERT INTO users(store_id,email,password_hash) VALUES(?,?,?)').run(id,email.toLowerCase(),hash);
    db.exec('COMMIT');return Number(id);
  }catch(e){db.exec('ROLLBACK');throw e;}
}
