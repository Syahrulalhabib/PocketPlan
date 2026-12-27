/**
 * Firestore-API-compatible adapter over Firebase Realtime Database (Admin SDK).
 *
 * Supports the exact subset used across PocketPlan's backend:
 *   collection, doc, get, set ({ merge }), update, add, delete,
 *   where (==, !=, >, >=, <, <=), orderBy (asc/desc), limit, batch.
 */

export function sanitizeRtdbValue(value, { keepNull = true } = {}) {
  if (value === undefined) return undefined;
  if (value === null) return keepNull ? null : undefined;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeRtdbValue(item, { keepNull }))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      const clean = sanitizeRtdbValue(v, { keepNull });
      if (clean !== undefined) out[k] = clean;
    }
    return out;
  }
  return value;
}

function cloneValue(val) {
  if (val === null || val === undefined) return val;
  return JSON.parse(JSON.stringify(val));
}

function joinPath(base, seg) {
  const b = String(base || '').replace(/^\/+|\/+$/g, '');
  const s = String(seg || '').replace(/^\/+|\/+$/g, '');
  if (!b) return s;
  if (!s) return b;
  return `${b}/${s}`;
}

function lastSegment(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

function getNestedField(obj, fieldPath) {
  if (!obj || typeof obj !== 'object') return undefined;
  const parts = String(fieldPath).split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function matchesFilter(docData, { field, op, value }) {
  const actual = getNestedField(docData, field);
  switch (op) {
    case '==': return actual === value;
    case '!=': return actual !== value;
    case '>': return actual !== undefined && actual !== null && actual > value;
    case '>=': return actual !== undefined && actual !== null && actual >= value;
    case '<': return actual !== undefined && actual !== null && actual < value;
    case '<=': return actual !== undefined && actual !== null && actual <= value;
    default:
      throw new Error(`rtdbAdapter: unsupported where operator "${op}"`);
  }
}

function compareValues(a, b, dir = 'asc') {
  const mul = dir === 'desc' ? -1 : 1;
  if (a === b) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * mul;
  return String(a).localeCompare(String(b)) * mul;
}

function makeDocSnapshot(docRef, rawVal) {
  const exists = rawVal !== null && rawVal !== undefined;
  return {
    id: docRef.id,
    exists,
    ref: docRef,
    data: () => (exists ? cloneValue(rawVal) : undefined)
  };
}

function makeQuerySnapshot(docSnaps) {
  return {
    docs: docSnaps,
    empty: docSnaps.length === 0,
    size: docSnaps.length,
    forEach: (cb) => docSnaps.forEach(cb)
  };
}

function flattenForBatch(basePath, obj, target) {
  for (const [k, v] of Object.entries(obj)) {
    const full = joinPath(basePath, k);
    if (v === undefined) continue;
    // Plain non-array objects flatten to leaf keys when merging to avoid parent/child collisions
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0) {
      flattenForBatch(full, v, target);
    } else {
      target[full] = v;
    }
  }
}

export function createRtdbAdapter(rtdb) {
  if (!rtdb) return null;

  const makeDocRef = (path) => {
    const cleanPath = String(path).replace(/^\/+|\/+$/g, '');
    const ref = {
      id: lastSegment(cleanPath),
      path: cleanPath,
      collection: (name) => makeCollectionRef(joinPath(cleanPath, name)),
      get: async () => {
        const snap = await rtdb.ref(cleanPath).once('value');
        return makeDocSnapshot(ref, snap.val());
      },
      set: async (data, opts = {}) => {
        const clean = sanitizeRtdbValue(data, { keepNull: true }) || {};
        if (opts && opts.merge) {
          if (Object.keys(clean).length > 0) {
            await rtdb.ref(cleanPath).update(clean);
          }
        } else {
          await rtdb.ref(cleanPath).set(clean);
        }
      },
      update: async (data) => {
        const clean = sanitizeRtdbValue(data, { keepNull: true }) || {};
        if (Object.keys(clean).length > 0) {
          await rtdb.ref(cleanPath).update(clean);
        }
      },
      delete: async () => {
        await rtdb.ref(cleanPath).remove();
      }
    };
    return ref;
  };

  const makeQuery = (path, state = { filters: [], orderBys: [], limitCount: null }) => {
    const cleanPath = String(path).replace(/^\/+|\/+$/g, '');
    const q = {
      path: cleanPath,
      where: (field, op, value) =>
        makeQuery(cleanPath, {
          ...state,
          filters: [...state.filters, { field, op, value }]
        }),
      orderBy: (field, direction = 'asc') =>
        makeQuery(cleanPath, {
          ...state,
          orderBys: [...state.orderBys, { field, direction: direction === 'desc' ? 'desc' : 'asc' }]
        }),
      limit: (n) =>
        makeQuery(cleanPath, {
          ...state,
          limitCount: Number(n)
        }),
      get: async () => {
        let rawMap = null;
        // Fast path: single equality filter on a top-level field leverages RTDB .indexOn
        const singleEq =
          state.filters.length === 1 &&
          state.filters[0].op === '==' &&
          !state.filters[0].field.includes('.') &&
          state.orderBys.length === 0;

        if (singleEq) {
          try {
            const { field, value } = state.filters[0];
            const snap = await rtdb.ref(cleanPath).orderByChild(field).equalTo(value).once('value');
            rawMap = snap.val();
          } catch {
            // Fallback to full node scan if index is not yet deployed
            const snap = await rtdb.ref(cleanPath).once('value');
            rawMap = snap.val();
          }
        } else {
          const snap = await rtdb.ref(cleanPath).once('value');
          rawMap = snap.val();
        }

        if (!rawMap || typeof rawMap !== 'object') {
          return makeQuerySnapshot([]);
        }

        let entries = Object.entries(rawMap)
          .filter(([, val]) => val !== null && val !== undefined)
          .map(([id, val]) => makeDocSnapshot(makeDocRef(joinPath(cleanPath, id)), val));

        if (state.filters.length > 0) {
          entries = entries.filter((snap) => {
            const d = snap.data();
            return state.filters.every((f) => matchesFilter(d, f));
          });
        }

        if (state.orderBys.length > 0) {
          entries.sort((a, b) => {
            const da = a.data();
            const db = b.data();
            for (const o of state.orderBys) {
              const cmp = compareValues(getNestedField(da, o.field), getNestedField(db, o.field), o.direction);
              if (cmp !== 0) return cmp;
            }
            return 0;
          });
        }

        if (typeof state.limitCount === 'number' && Number.isFinite(state.limitCount) && state.limitCount >= 0) {
          entries = entries.slice(0, state.limitCount);
        }

        return makeQuerySnapshot(entries);
      }
    };
    return q;
  };

  const makeCollectionRef = (path) => {
    const cleanPath = String(path).replace(/^\/+|\/+$/g, '');
    const queryBase = makeQuery(cleanPath);
    return {
      ...queryBase,
      id: lastSegment(cleanPath),
      doc: (id) => {
        if (id !== undefined && id !== null && String(id) !== '') {
          return makeDocRef(joinPath(cleanPath, String(id)));
        }
        const generatedKey = rtdb.ref(cleanPath).push().key;
        return makeDocRef(joinPath(cleanPath, generatedKey));
      },
      add: async (data) => {
        const clean = sanitizeRtdbValue(data, { keepNull: true }) || {};
        const childRef = rtdb.ref(cleanPath).push();
        await childRef.set(clean);
        return makeDocRef(joinPath(cleanPath, childRef.key));
      }
    };
  };

  return {
    __isRtdbAdapter: true,
    rawRtdb: rtdb,
    collection: (name) => makeCollectionRef(name),
    doc: (path) => makeDocRef(path),
    batch: () => {
      const ops = [];
      return {
        set: (docRef, data, opts = {}) => {
          ops.push({ type: 'set', path: docRef.path, data, merge: Boolean(opts?.merge) });
        },
        update: (docRef, data) => {
          ops.push({ type: 'set', path: docRef.path, data, merge: true });
        },
        delete: (docRef) => {
          ops.push({ type: 'delete', path: docRef.path });
        },
        commit: async () => {
          if (ops.length === 0) return;
          const updates = {};
          for (const op of ops) {
            if (op.type === 'delete') {
              updates[op.path] = null;
            } else {
              const clean = sanitizeRtdbValue(op.data, { keepNull: true }) || {};
              if (op.merge) {
                flattenForBatch(op.path, clean, updates);
              } else {
                updates[op.path] = clean;
              }
            }
          }
          if (Object.keys(updates).length > 0) {
            await rtdb.ref().update(updates);
          }
        }
      };
    }
  };
}
