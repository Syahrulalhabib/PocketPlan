import assert from 'node:assert';
import { createRtdbAdapter, sanitizeRtdbValue } from './rtdbAdapter.js';

// Minimal in-memory fake mirroring Firebase Admin RTDB .ref().once/set/update/remove/push
function createFakeRtdb() {
  const root = {};
  let autoId = 1;

  const split = (p) => String(p || '').split('/').filter(Boolean);
  const getAt = (p) => {
    let cur = root;
    for (const part of split(p)) {
      if (cur === null || cur === undefined || typeof cur !== 'object') return null;
      cur = cur[part];
    }
    return cur === undefined ? null : JSON.parse(JSON.stringify(cur));
  };
  const setAt = (p, val) => {
    const parts = split(p);
    if (parts.length === 0) return;
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    }
    const leaf = parts[parts.length - 1];
    if (val === null || val === undefined) {
      delete cur[leaf];
    } else {
      cur[leaf] = JSON.parse(JSON.stringify(val));
    }
  };

  const makeRef = (path = '') => ({
    get key() {
      const parts = split(path);
      return parts[parts.length - 1] || null;
    },
    once: async () => ({ val: () => getAt(path) }),
    set: async (val) => setAt(path, val),
    update: async (updates) => {
      for (const [k, v] of Object.entries(updates)) {
        const target = path ? `${path}/${k}` : k;
        setAt(target, v);
      }
    },
    remove: async () => setAt(path, null),
    push: () => {
      const key = `push_${autoId++}`;
      const childPath = path ? `${path}/${key}` : key;
      return makeRef(childPath);
    },
    orderByChild: (field) => ({
      equalTo: (value) => ({
        once: async () => {
          const map = getAt(path);
          if (!map || typeof map !== 'object') return { val: () => null };
          const filtered = {};
          for (const [k, v] of Object.entries(map)) {
            if (v && v[field] === value) filtered[k] = v;
          }
          return { val: () => (Object.keys(filtered).length ? filtered : null) };
        }
      })
    })
  });

  return { ref: (p = '') => makeRef(p), _dump: () => root };
}

async function run() {
  console.log('Running RTDB Adapter unit tests...');

  // 1. Sanitize removes undefined recursively, keeps null & converts Date
  const clean = sanitizeRtdbValue({
    a: 1,
    b: undefined,
    c: null,
    arr: [1, undefined, 'x'],
    nested: { ok: true, drop: undefined }
  });
  assert.deepStrictEqual(clean, { a: 1, c: null, arr: [1, 'x'], nested: { ok: true } });

  const db = createRtdbAdapter(createFakeRtdb());

  // 2. set, merge, null-delete, get
  const uRef = db.collection('users').doc('u1');
  assert.strictEqual((await uRef.get()).exists, false);
  await uRef.set({ name: 'Syahrul', baseBalance: 500000, tempFlag: 'x', extra: undefined });
  let snap = await uRef.get();
  assert.strictEqual(snap.exists, true);
  assert.strictEqual(snap.data().name, 'Syahrul');
  assert.strictEqual('extra' in snap.data(), false);

  await uRef.set({ currentStreak: 7, tempFlag: null }, { merge: true });
  snap = await uRef.get();
  assert.strictEqual(snap.data().name, 'Syahrul');
  assert.strictEqual(snap.data().currentStreak, 7);
  assert.strictEqual(snap.data().tempFlag, undefined);

  // 3. add, where, orderBy, limit
  const txCol = uRef.collection('transactions');
  const d1 = await txCol.add({ type: 'Expense', amount: 25000, date: '2026-12-25', createdAt: '2026-12-25T10:00:00Z' });
  await txCol.add({ type: 'Expense', amount: 40000, date: '2026-12-26', createdAt: '2026-12-26T09:00:00Z' });
  await txCol.add({ type: 'Income', amount: 100000, date: '2026-12-27', createdAt: '2026-12-27T08:00:00Z' });
  assert.ok(d1.id.startsWith('push_'));

  const eqSnap = await txCol.where('date', '==', '2026-12-26').get();
  assert.strictEqual(eqSnap.size, 1);
  assert.strictEqual(eqSnap.docs[0].data().amount, 40000);

  const rangeSnap = await txCol.where('date', '>=', '2026-12-25').where('date', '<=', '2026-12-26').get();
  assert.strictEqual(rangeSnap.size, 2);

  const latestSnap = await txCol.orderBy('createdAt', 'desc').limit(1).get();
  assert.strictEqual(latestSnap.size, 1);
  assert.strictEqual(latestSnap.docs[0].data().type, 'Income');

  // 4. telegram_links single equality lookup (fast path)
  await db.collection('telegram_links').doc('12345').set({ uid: 'u1' });
  const linkSnap = await db.collection('telegram_links').where('uid', '==', 'u1').limit(1).get();
  assert.strictEqual(linkSnap.size, 1);
  assert.strictEqual(linkSnap.docs[0].id, '12345');

  // 5. Atomic batch move (tg_1 -> u2)
  await db.collection('users').doc('tg_1').collection('transactions').doc('t1').set({ type: 'Expense', amount: 15000, date: '2026-12-27' });
  const srcSnap = await db.collection('users').doc('tg_1').collection('transactions').get();
  const batch = db.batch();
  for (const d of srcSnap.docs) {
    const newRef = db.collection('users').doc('u2').collection('transactions').doc(d.id);
    batch.set(newRef, d.data(), { merge: true });
    batch.delete(d.ref);
  }
  await batch.commit();
  assert.strictEqual((await db.collection('users').doc('tg_1').collection('transactions').get()).empty, true);
  assert.strictEqual((await db.collection('users').doc('u2').collection('transactions').get()).size, 1);

  // 6. delete doc
  await d1.delete();
  assert.strictEqual((await d1.get()).exists, false);

  // 7. Arrays preserved cleanly
  await uRef.set({ achievementsSeen: ['streak_3', 'streak_7'] }, { merge: true });
  assert.deepStrictEqual((await uRef.get()).data().achievementsSeen, ['streak_3', 'streak_7']);

  console.log('All RTDB Adapter unit tests passed! ✅');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
