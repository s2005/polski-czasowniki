(function (root) {
  'use strict';
  const done = new Set(['forms', 'sent', 'words']);
  const maps = new Set(['plc-mist', 'plc-bmist']);
  const own = (o, k) => Object.hasOwn(o || {}, k);
  const object = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const record = () => Object.create(null);
  const allowed = p => Array.isArray(p) && p.every(x => typeof x === 'string' && x.length && x.length <= 512) &&
    ((p[0] === 'plc-done' && p.length === 3 && done.has(p[1])) ||
    (maps.has(p[0]) && p.length === 2) ||
    (p[0] === 'plc-days' && p.length === 3 && /^\d{4}-\d{2}-\d{2}$/.test(p[1])));
  function leaves(data) {
    const m = new Map();
    const add = (path, value) => { if (allowed(path) && Number.isSafeInteger(value) && value > 0) m.set(JSON.stringify(path), value); };
    for (const kind of done) for (const [k,v] of Object.entries(data['plc-done']?.[kind] || {})) add(['plc-done',kind,k],v);
    for (const kind of maps) for (const [k,v] of Object.entries(data[kind] || {})) add([kind,k],v);
    for (const [day, counters] of Object.entries(data['plc-days'] || {}))
      if (object(counters)) for (const [k,v] of Object.entries(counters)) add(['plc-days',day,k],v);
    return m;
  }
  function changes(before, after) {
    const old = leaves(before), next = leaves(after), ops = [];
    for (const k of new Set([...old.keys(), ...next.keys()])) {
      const was = old.get(k) || 0, now = next.get(k) || 0;
      if (was === now) continue;
      const path = JSON.parse(k);
      ops.push(path[0] === 'plc-done'
        ? {path, set: now}
        : {path, add: now - was});
    }
    return ops;
  }
  function validate(batch) {
    if (!object(batch) || batch.version !== 1 || !/^[a-zA-Z0-9_-]{16,128}$/.test(batch.id ?? '') ||
        !Number.isSafeInteger(batch.clock) || batch.clock < 1 ||
        !Array.isArray(batch.ops) || !batch.ops.length || batch.ops.length > 20000)
      throw new Error('Invalid progress batch');
    for (const op of batch.ops) {
      if (!object(op) || !allowed(op.path) || own(op,'set') === own(op,'add') ||
          (own(op,'set') && (!Number.isSafeInteger(op.set) || op.set < 0)) ||
          (own(op,'add') && (!Number.isSafeInteger(op.add) || op.add === 0 || op.path[0] === 'plc-done')))
        throw new Error('Invalid progress operation');
    }
    return batch;
  }
  function buildBatch({id, clock, before, after}) {
    const ops = changes(before, after);
    return ops.length ? validate({version: 1, id, clock, ops}) : null;
  }
  function replay(batches) {
    const unique = new Map(), values = new Map();
    for (const item of batches) {
      const batch = validate(item);
      const normalized = JSON.stringify([batch.clock, batch.ops.map(o => [o.path, o.set ?? null, o.add ?? null])]);
      if (unique.has(batch.id) && unique.get(batch.id).normalized !== normalized) throw new Error('Conflicting progress batch ID');
      unique.set(batch.id,{batch,normalized});
    }
    for (const {batch} of [...unique.values()].sort((a,b) => a.batch.clock - b.batch.clock || (a.batch.id < b.batch.id ? -1 : 1)))
      for (const op of batch.ops) {
        const k = JSON.stringify(op.path);
        const next = own(op,'set') ? op.set : Math.max(0, (values.get(k) || 0) + op.add);
        if (!Number.isSafeInteger(next)) throw new Error('Progress counter out of range');
        values.set(k,next);
      }
    const result = {'plc-done':{forms:record(),sent:record(),words:record()}, 'plc-mist':record(), 'plc-bmist':record(), 'plc-days':record()};
    for (const [k,value] of values) {
      if (!value) continue;
      const path = JSON.parse(k);
      let current = result;
      for (const part of path.slice(0,-1)) current = current[part] ??= record();
      current[path.at(-1)] = value;
    }
    return result;
  }

  // Auth is intentionally injected: this transport never stores a credential.
  function drive({fetch, getAccessToken, filePrefix:prefix = 'polish-trainer-progress-v1-'}) {
    if (!/^[a-z0-9-]{8,64}$/.test(prefix)) throw new Error('Invalid Drive file prefix');
    const requestWithTimeout = options => ({...options, signal: AbortSignal.timeout(20000)});
    const api = 'https://www.googleapis.com/drive/v3/';
    const upload = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    async function request(url, options = {}, permittedFailure) {
      const token = await getAccessToken();
      if (typeof token !== 'string' || !token) throw new Error('Google Drive authorization required');
      const response = await fetch(url, requestWithTimeout({...options, redirect:'error', headers:{...options.headers, Authorization:'Bearer ' + token}}));
      if (!response.ok && response.status !== permittedFailure) throw new Error('Google Drive request failed (' + response.status + ')');
      return response;
    }
    async function read(id) {
      const r = await request(api + 'files/' + encodeURIComponent(id) + '?alt=media');
      return validate(await r.json());
    }
    return {
      async allocateId() {
        const r = await request(api + 'files/generateIds?count=1&space=appDataFolder');
        const id = (await r.json()).ids?.[0];
        if (!/^[a-zA-Z0-9_-]{16,128}$/.test(id ?? '')) throw new Error('Google Drive did not return a file ID');
        return id;
      },
      async list() {
        const result = [], seen = new Set(), pages = new Set();
        let token;
        do {
          const params = new URLSearchParams({spaces:'appDataFolder', q:`name contains '${prefix}' and trashed = false`, fields:'nextPageToken,files(id,name)', pageSize:'100'});
          if (token) {
            if (pages.has(token)) throw new Error('Repeated Drive page token');
            pages.add(token); params.set('pageToken',token);
          }
          const r = await request(api + 'files?' + params);
          const page = await r.json();
          for (const file of page.files || []) {
            if (file.name?.startsWith(prefix) && !seen.has(file.id)) {
              const batch = await read(file.id);
              if (file.name !== prefix + batch.id + '.json') throw new Error('Progress file name mismatch');
              result.push(batch); seen.add(file.id);
            }
          }
          token = page.nextPageToken;
        } while (token);
        return result;
      },
      // Persist the pre-generated ID with the batch before calling put. A retry
      // after a lost response must reuse the ID, not allocate a new one.
      async put(batch, fileId) {
        validate(batch);
        if (!/^[a-zA-Z0-9_-]{16,128}$/.test(fileId ?? '')) throw new Error('Invalid Drive file ID');
        const boundary = 'polish_trainer_' + fileId;
        const part = (data, type) => '--' + boundary + '\r\nContent-Type: ' + type + '\r\n\r\n' + JSON.stringify(data) + '\r\n';
        const body = part({id:fileId,name:prefix+batch.id+'.json',parents:['appDataFolder'],mimeType:'application/json'},'application/json; charset=UTF-8') +
          part(batch,'application/json; charset=UTF-8') + '--' + boundary + '--\r\n';
        const r = await request(upload, {method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},409);
        if (r.status === 409) {
          const prior = await read(fileId);
          replay([prior,batch]);
          if (prior.id !== batch.id) throw new Error('Progress file ID mismatch');
        }
      }
    };
  }
  // One journal per authorized account. The caller must serialize this with
  // local edits and atomically persist each whole journal before acknowledging it.
  function queue(journal, before, after, id) {
    const clock = journal.clock + 1;
    const batch = buildBatch({id, clock, before, after});
    return batch ? {...journal, clock, pending:[...journal.pending,{batch}]} : journal;
  }
  async function synchronize(journal, transport, persist) {
    const remote = await transport.list();
    const update = replay([...remote,...journal.pending.map(entry => entry.batch)]);
    let next = {...journal, clock:remote.reduce((max,batch) => Math.max(max,batch.clock),journal.clock)};
    while (next.pending.length) {
      let [first,...rest] = next.pending;
      if (!first.fileId) {
        first = {...first,fileId:await transport.allocateId()};
        next = {...next,pending:[first,...rest]};
        await persist(next);
      }
      await transport.put(first.batch,first.fileId);
      next = {...next,pending:rest};
      await persist(next);
    }
    await persist(next);
    return {journal:next,progress:update};
  }
  const api = {buildBatch,replay,drive,queue,synchronize};
  if (typeof module !== 'undefined') module.exports = api;
  else root.driveProgress = api;
})(globalThis);
