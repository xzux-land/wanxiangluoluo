import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const token = () => randomBytes(32).toString('hex')
const hash = (value) => createHash('sha256').update(value).digest('hex')
export const ttl = 7 * 86400

export function openAuth(file) {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS identities(app TEXT, oid TEXT, uid TEXT REFERENCES users, PRIMARY KEY(app,oid));
    CREATE TABLE IF NOT EXISTS unions(platform TEXT, union_id TEXT, uid TEXT REFERENCES users, PRIMARY KEY(platform,union_id), UNIQUE(platform,uid));
    CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY, uid TEXT REFERENCES users, channel TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY, path TEXT, expires INTEGER);
  `)
  const sql = (text) => db.prepare(text)
  return {
    db,
    start(path) {
      const key = token()
      sql('DELETE FROM attempts WHERE expires<=?').run(Date.now())
      sql('INSERT INTO attempts VALUES(?,?,?)').run(hash(key), path, Date.now() + 300000)
      return key
    },
    consume(key) {
      return sql('DELETE FROM attempts WHERE key=? AND expires>? RETURNING path').get(hash(key), Date.now())
        ?.path
    },
    login(channel, app, platform, { openid, unionid }, previous) {
      if (!app || !platform || !openid) throw Error('Missing identity')
      db.exec('BEGIN IMMEDIATE')
      try {
        const local = sql('SELECT uid FROM identities WHERE app=? AND oid=?').get(app, openid)?.uid
        const shared =
          unionid && sql('SELECT uid FROM unions WHERE platform=? AND union_id=?').get(platform, unionid)?.uid
        if (local && shared && local !== shared) throw Error('Identity conflict')
        const uid = local || shared || randomUUID()
        const created = !local && !shared
        if (created) sql('INSERT INTO users VALUES(?,?)').run(uid, Date.now())
        if (!local) sql('INSERT INTO identities VALUES(?,?,?)').run(app, openid, uid)
        if (unionid && !shared) sql('INSERT INTO unions VALUES(?,?,?)').run(platform, unionid, uid)
        const key = token()
        sql('DELETE FROM sessions WHERE expires<=? OR (key=? AND channel=?)').run(
          Date.now(),
          hash(previous || ''),
          channel,
        )
        sql('INSERT INTO sessions VALUES(?,?,?,?)').run(hash(key), uid, channel, Date.now() + ttl * 1000)
        db.exec('COMMIT')
        return { uid, created, key }
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    read(key, channel) {
      return sql('SELECT uid FROM sessions WHERE key=? AND channel=? AND expires>?').get(
        hash(key),
        channel,
        Date.now(),
      )?.uid
    },
    revoke(key, channel) {
      sql('DELETE FROM sessions WHERE key=? AND channel=?').run(hash(key), channel)
    },
    close() {
      db.close()
    },
  }
}
