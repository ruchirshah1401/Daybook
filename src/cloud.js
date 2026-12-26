/* The online copy: gives Daybook's store the same `db` it has on Claude, backed by the person's own Firebase project.
   The store itself keeps the full copy on the device and the queue of unsent changes, so Firestore's own cache stays off. */
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, FieldPath, getDocsFromServer, connectFirestoreEmulator } from 'firebase/firestore';
import { enc, dec, leaves } from './codec.js';

const CODES = { 'permission-denied': 'not_granted', unauthenticated: 'not_granted', 'resource-exhausted': 'resource_exhausted', 'invalid-argument': 'invalid_argument', 'not-found': 'invalid_argument' };
const fail = e => { throw { code: CODES[e && e.code] || 'unavailable', message: String((e && e.message) || e) }; };

export function connect(config) {
  if (!config) return { ready: Promise.resolve(null), user: null };
  const app = initializeApp(config), auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const fs = initializeFirestore(app, { localCache: memoryLocalCache() });
  if (config.emulator) { connectAuthEmulator(auth, 'http://' + config.emulator + ':9099', { disableWarnings: true }); connectFirestoreEmulator(fs, config.emulator, 8080); }
  const me = { user: null, 
    // checks that the online copy can really be opened, so nobody ends up signed in to a Daybook that can't load
    signIn: async (email, pass) => {
      const { user } = await signInWithEmailAndPassword(auth, email, pass);
      try { await api(fs, 'users/' + user.uid + '/').list('meta'); } catch (e) { await signOut(auth); throw { code: e.code === 'not_granted' ? 'rules' : 'network' }; }
    }, signOut: () => signOut(auth) };
  me.ready = new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); me.user = u; res(u ? api(fs, 'users/' + u.uid + '/') : null); }, () => res(null)); });
  return me;
}

function api(fs, root) {
  return {
    list: c => getDocsFromServer(collection(fs, root + c)).then(s => s.docs.map(d => ({ id: d.id, data: dec(d.data()) })), fail),
    collection: c => ({
      onSnapshot: (next, error) => onSnapshot(collection(fs, root + c), { includeMetadataChanges: true },
        s => next({ docs: s.docs.map(d => ({ id: d.id, data: () => dec(d.data()) })), metadata: { fromCache: s.metadata.fromCache } }),
        e => { try { fail(e); } catch (x) { error(x); } })
    }),
    doc: k => {
      const ref = doc(fs, root + k);
      return {
        set: d => setDoc(ref, enc(d)).catch(fail),
        update: d => { const l = leaves(d); return l.length ? updateDoc(ref, ...l.flatMap(([p, v]) => [new FieldPath(...p), v])).catch(fail) : Promise.resolve(); },
        delete: () => deleteDoc(ref).catch(fail)
      };
    }
  };
}
