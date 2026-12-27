import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRtdbAdapter } from './rtdbAdapter.js';

let initialized = false;
let db = null;
let rawFirestore = null;
let rawRtdb = null;
let dbMode = 'demo';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const initFirebaseAdmin = () => {
  if (initialized) return db;
  if (process.env.SKIP_FIREBASE_INIT) return db;

  const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const serviceAccountBase64 = process.env.GOOGLE_SERVICE_ACCOUNT_BASE64;
  const databaseURL = (process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || '').trim();
  const requestedBackend = (process.env.DB_BACKEND || 'rtdb').trim().toLowerCase();

  try {
    let credential;
    if (serviceAccountBase64) {
      const json = JSON.parse(Buffer.from(serviceAccountBase64, 'base64').toString('utf8'));
      credential = admin.credential.cert(json);
    } else {
      const candidates = [
        serviceAccountPath,
        serviceAccountPath && path.resolve(process.cwd(), serviceAccountPath),
        serviceAccountPath && path.resolve(__dirname, '..', serviceAccountPath),
        path.resolve(__dirname, '../ServiceAccount.json'),
        path.resolve(process.cwd(), 'backend/ServiceAccount.json'),
        path.resolve(process.cwd(), 'ServiceAccount.json')
      ].filter(Boolean);

      const foundPath = candidates.find((p) => fs.existsSync(p));
      if (foundPath) {
        credential = admin.credential.cert(foundPath);
      }
    }

    if (credential) {
      const initOpts = databaseURL ? { credential, databaseURL } : { credential };
      if (!admin.apps.length) {
        admin.initializeApp(initOpts);
      }
      rawFirestore = admin.firestore();
      if (databaseURL) {
        rawRtdb = admin.database();
      }

      if (requestedBackend === 'firestore' || !rawRtdb) {
        db = rawFirestore;
        dbMode = 'firestore';
        if (requestedBackend !== 'firestore' && !rawRtdb) {
          console.warn('FIREBASE_DATABASE_URL not set — temporarily falling back to Firestore.');
        } else {
          console.log('Firebase Admin initialized (Firestore rollback mode)');
        }
      } else {
        db = createRtdbAdapter(rawRtdb);
        dbMode = 'rtdb';
        console.log('Firebase Admin initialized (Realtime Database mode)');
      }
      initialized = true;
    } else {
      console.warn('Firebase Admin not initialized (service account missing). Using in-memory data.');
    }
  } catch (err) {
    console.warn('Firebase Admin init failed, falling back to in-memory data', err?.message);
  }

  return db;
};

export const getDb = () => db;
export const getDbMode = () => dbMode;
export const getRawFirestore = () => rawFirestore;
export const getRawRtdb = () => rawRtdb;
export const getAdminAuth = () => (initialized ? admin.auth() : null);
