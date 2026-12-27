/**
 * Idempotent, read-only-on-source Firestore -> Firebase Realtime Database migration script.
 *
 * Usage:
 *   node backend/scripts/migrateFirestoreToRtdb.js --dry-run
 *   node backend/scripts/migrateFirestoreToRtdb.js --dry-run --backup
 *   node backend/scripts/migrateFirestoreToRtdb.js --execute
 *   node backend/scripts/migrateFirestoreToRtdb.js --verify
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initFirebaseAdmin, getRawFirestore, getRawRtdb } from '../lib/firebaseAdmin.js';
import { sanitizeRtdbValue } from '../lib/rtdbAdapter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const TOP_COLLECTIONS = [
  'users',
  'telegram_links',
  'telegramUsers',
  'telegram_web_codes',
  'telegram_codes',
  'system_meta',
  'temp_messages'
];
const USER_SUBCOLLECTIONS = ['transactions', 'goals', 'budgets'];
const INVALID_KEY_RE = /[.#$\[\]/]/;

const args = new Set(process.argv.slice(2));
const isExecute = args.has('--execute');
const isVerify = args.has('--verify');
const isBackup = args.has('--backup');
const isDryRun = args.has('--dry-run') || (!isExecute && !isVerify && !isBackup);

function validateKey(key, context) {
  if (INVALID_KEY_RE.test(key)) {
    throw new Error(`Invalid RTDB key "${key}" found at ${context}. Clean or rename before migrating.`);
  }
}

async function exportFirestoreTree(fsDb) {
  const tree = {};
  const counts = {};

  for (const col of TOP_COLLECTIONS) {
    tree[col] = {};
    counts[col] = 0;
    const snap = await fsDb.collection(col).get();
    for (const doc of snap.docs) {
      validateKey(doc.id, `${col}/${doc.id}`);
      const data = sanitizeRtdbValue(doc.data(), { keepNull: false }) || {};
      tree[col][doc.id] = data;
      counts[col]++;

      if (col === 'users') {
        for (const sub of USER_SUBCOLLECTIONS) {
          const subSnap = await doc.ref.collection(sub).get();
          if (!subSnap.empty) {
            const subKey = `users/*/${sub}`;
            counts[subKey] = (counts[subKey] || 0) + subSnap.size;
            tree.users[doc.id][sub] = {};
            for (const sdoc of subSnap.docs) {
              validateKey(sdoc.id, `users/${doc.id}/${sub}/${sdoc.id}`);
              tree.users[doc.id][sub][sdoc.id] = sanitizeRtdbValue(sdoc.data(), { keepNull: false }) || {};
            }
          }
        }
      }
    }
  }

  return { tree, counts };
}

function writeBackup(tree) {
  const backupDir = path.resolve(__dirname, '../../backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outPath = path.join(backupDir, `firestore-export-${stamp}.json`);
  fs.writeFileSync(outPath, JSON.stringify(tree, null, 2), 'utf8');
  return outPath;
}

async function writeTreeToRtdb(rtdb, tree) {
  const updates = {};
  let totalDocs = 0;

  for (const [col, docsMap] of Object.entries(tree)) {
    for (const [docId, docVal] of Object.entries(docsMap)) {
      if (col === 'users') {
        const { transactions, goals, budgets, ...profileFields } = docVal;
        for (const [k, v] of Object.entries(profileFields)) {
          if (INVALID_KEY_RE.test(k)) continue;
          updates[`users/${docId}/${k}`] = v;
        }
        totalDocs++;
        for (const [subName, subMap] of Object.entries({ transactions, goals, budgets })) {
          if (!subMap) continue;
          for (const [sid, sval] of Object.entries(subMap)) {
            updates[`users/${docId}/${subName}/${sid}`] = sval;
            totalDocs++;
          }
        }
      } else {
        updates[`${col}/${docId}`] = docVal;
        totalDocs++;
      }
    }
  }

  const keys = Object.keys(updates);
  const CHUNK_SIZE = 250;
  for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
    const chunk = {};
    for (const k of keys.slice(i, i + CHUNK_SIZE)) {
      chunk[k] = updates[k];
    }
    await rtdb.ref().update(chunk);
  }
  return { totalPaths: keys.length, totalDocs };
}

async function verifyRtdbMatchesFirestore(rtdb, tree) {
  let mismatches = 0;
  const report = [];

  for (const [col, docsMap] of Object.entries(tree)) {
    const rtdbSnap = await rtdb.ref(col).once('value');
    const rtdbCol = rtdbSnap.val() || {};
    const expectedIds = Object.keys(docsMap).filter((id) => {
      const v = docsMap[id];
      return v && typeof v === 'object' && Object.keys(v).length > 0;
    });
    const skippedEmpty = Object.keys(docsMap).length - expectedIds.length;
    const missing = expectedIds.filter((id) => rtdbCol[id] === undefined);

    if (missing.length > 0) {
      mismatches += missing.length;
      report.push(`MISMATCH ${col}: ${missing.length} missing docs (sample: ${missing.slice(0, 3).join(', ')})`);
    } else {
      const note = skippedEmpty > 0 ? ` (${skippedEmpty} empty doc omitted by RTDB)` : '';
      report.push(`OK ${col}: ${expectedIds.length} docs match${note}`);
    }

    if (col === 'users') {
      let subExpected = 0;
      let subMissing = 0;
      for (const uid of expectedIds) {
        for (const sub of USER_SUBCOLLECTIONS) {
          const expSub = docsMap[uid]?.[sub] || {};
          const expSubIds = Object.keys(expSub);
          subExpected += expSubIds.length;
          const actSub = rtdbCol[uid]?.[sub] || {};
          for (const sid of expSubIds) {
            if (actSub[sid] === undefined) {
              subMissing++;
              mismatches++;
            } else if (expSub[sid].amount !== undefined && actSub[sid].amount !== expSub[sid].amount) {
              subMissing++;
              mismatches++;
              report.push(`VALUE MISMATCH users/${uid}/${sub}/${sid}.amount`);
            }
          }
        }
        if (docsMap[uid].baseBalance !== undefined && rtdbCol[uid]?.baseBalance !== docsMap[uid].baseBalance) {
          mismatches++;
          report.push(`VALUE MISMATCH users/${uid}.baseBalance`);
        }
      }
      report.push(`${subMissing === 0 ? 'OK' : 'MISMATCH'} users/* subcollections: ${subExpected} expected, ${subMissing} missing/mismatched`);
    }
  }

  return { mismatches, report };
}

async function main() {
  initFirebaseAdmin();
  const fsDb = getRawFirestore();
  const rtdb = getRawRtdb();

  if (!fsDb) {
    console.error('FATAL: Firestore could not be initialized. Check ServiceAccount.json.');
    process.exit(1);
  }
  if ((isExecute || isVerify) && !rtdb) {
    console.error('FATAL: FIREBASE_DATABASE_URL is not set.');
    process.exit(1);
  }

  console.log('Reading Firestore (read-only)...');
  const { tree, counts } = await exportFirestoreTree(fsDb);
  console.log('Firestore document counts:');
  for (const [k, v] of Object.entries(counts)) {
    console.log(`  - ${k}: ${v}`);
  }

  if (isBackup) {
    const outPath = writeBackup(tree);
    console.log(`Backup written to: ${outPath}`);
  }

  if (isExecute) {
    console.log('Writing data to Realtime Database...');
    const res = await writeTreeToRtdb(rtdb, tree);
    console.log(`Migration complete: ${res.totalDocs} documents (${res.totalPaths} RTDB paths updated).`);
  }

  if (isVerify) {
    console.log('Verifying RTDB against Firestore...');
    const { mismatches, report } = await verifyRtdbMatchesFirestore(rtdb, tree);
    for (const line of report) console.log('  ' + line);
    if (mismatches > 0) {
      console.error(`VERIFY FAILED: ${mismatches} mismatches found.`);
      process.exit(1);
    }
    console.log('VERIFY PASSED: 100% of Firestore documents & key fields exist in RTDB! ✅');
  }

  if (isDryRun && !isBackup && !isExecute && !isVerify) {
    console.log('Dry-run only. No data written to RTDB.');
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
