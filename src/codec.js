/* Firestore can't hold a list directly inside a list, so an inner list is stored as {"~l": [...]}. */
const plain = x => x && typeof x === 'object' && !Array.isArray(x);
export const enc = (x, inList) => Array.isArray(x) ? (inList ? { '~l': x.map(y => enc(y, true)) } : x.map(y => enc(y, true)))
  : plain(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, enc(v)])) : x;
export const dec = x => Array.isArray(x) ? x.map(dec)
  : plain(x) ? (Array.isArray(x['~l']) ? x['~l'].map(dec) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, dec(v)]))) : x;
/* The changed fields as [path, value] pairs: objects merge, everything else replaces, as Daybook's store expects. */
export const leaves = (o, at = []) => Object.entries(o).flatMap(([k, v]) => v === undefined ? [] : plain(v) ? leaves(v, [...at, k]) : [[[...at, k], enc(v)]]);
