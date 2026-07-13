import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SessionLog } from '../types'

interface DriveEnglishDB extends DBSchema {
  sessions: {
    key: number
    value: SessionLog
    indexes: { 'by-startedAt': number }
  }
}

let dbPromise: Promise<IDBPDatabase<DriveEnglishDB>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<DriveEnglishDB>('drive-english', 1, {
      upgrade(db) {
        const store = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true })
        store.createIndex('by-startedAt', 'startedAt')
      },
    })
  }
  return dbPromise
}

export async function saveSessionLog(log: SessionLog): Promise<number> {
  const db = await getDb()
  return db.add('sessions', log) as unknown as number
}

export async function getAllSessionLogs(): Promise<SessionLog[]> {
  const db = await getDb()
  return db.getAllFromIndex('sessions', 'by-startedAt')
}
