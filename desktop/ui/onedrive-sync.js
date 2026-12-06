(function (root) {
  'use strict';
  // This module does not authenticate or make HTTP calls. A native adapter must
  // serialize verified cloud snapshots and keep tokens outside the WebView.
  const scopes = ['plc-done', 'plc-mist', 'plc-bmist', 'plc-days'];
  const normalize = value => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map(k => [k, normalize(value[k])]));
    }
    return value;
  };
  const learning = data => Object.fromEntries(scopes.filter(k => Object.hasOwn(data, k)).map(k => [k, data[k]]));
  const equivalent = (a, b) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
  const validSnapshot = snapshot => snapshot !== null && typeof snapshot?.etag === 'string' &&
    snapshot.etag !== '' && snapshot.progress && Object.getPrototypeOf(snapshot.progress) === Object.prototype;

  function createSync({disk, cloud}) {
    let flight;
    const run = () => {
      if (flight) return flight;
      flight = Promise.resolve().then(cycle).finally(() => { flight = undefined; });
      return flight;
    };

    // Disk snapshots include a monotonically increasing revision and a persisted
    // baseline for this exact OneDrive account. The disk adapter handles atomicity.
    async function cycle() {
      const local = await disk.read();
      const contents = learning(local.progress);
      try {
        const remote = await cloud.read();
        if (remote !== null && !validSnapshot(remote)) return 'unverified';
        if (remote && equivalent(remote.progress, contents)) {
          return await disk.ack(local.base, local.revision, remote) ? 'synced' : 'on-device';
        }

        if (!remote && local.base) return 'conflict'; // deleting a cloud file is not consent to recreate it
        if (remote && !local.base) return 'choose-copy'; // first use is never an implicit replacement
        if (remote && !local.dirty) {
          return await disk.adopt(local.base, local.revision, remote) ? 'synced' : 'on-device';
        }
        if (remote && !equivalent(remote.progress, local.base.progress)) return 'conflict';

        // Write must use Graph's documented guarded session (or equivalent).
        // A missing object requires exclusive creation, never a blind upsert.
        const receipt = await cloud.write(contents, {ifMatch: remote?.etag ?? null, createOnly: !remote});
        if (!validSnapshot(receipt) || !receipt.verified || !equivalent(receipt.progress, contents)) {
          return 'unverified';
        }
        return await disk.ack(local.base, local.revision, receipt) ? 'synced' : 'on-device';
      } catch (error) {
        if (error?.code === 'precondition') return 'conflict';
        if (error?.code === 'sign-in') return 'sign-in';
        return 'on-device';
      }
    }
    return {run};
  }

  if (typeof module !== 'undefined') module.exports = createSync;
  else root.createOneDriveSync = createSync;
})(globalThis);
