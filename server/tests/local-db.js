import { homedir } from 'node:os'
import path from 'node:path'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'

// A throw-away MongoDB on this computer. A replica set, because orders use transactions.
// The first run downloads MongoDB (about 75 MB) into the user's cache folder.
export async function startLocalDb() {
  const db = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ args: ['--wiredTigerCacheSizeGB', '0.25'] }],
    binary: { version: '8.0.4', downloadDir: path.join(homedir(), '.cache', 'mongodb-binaries') },
  })
  return { uri: (name = 'test') => db.getUri(name), stop: () => db.stop() }
}
