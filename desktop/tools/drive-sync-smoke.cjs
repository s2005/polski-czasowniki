// Developer smoke test: opens Google consent in the system browser.
// Tokens are held only in memory. Uses a distinct test filename prefix.
const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { randomBytes, createHash, randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const sync = require('../ui/drive-progress.js');

async function authorize(config) {
  const {client_id, client_secret} = config;
  if (!typeofClient(client_id) || typeof client_secret !== 'string' || !client_secret)
    throw Error('Use an OAuth Desktop app configuration JSON downloaded from Google Cloud');
  const state = randomBytes(32).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  let done;
  const server = createServer((req,res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const code = url.searchParams.get('code');
    const valid = req.method === 'GET' && url.pathname === '/oauth' && url.searchParams.get('state') === state;
    res.writeHead(valid ? 200 : 400, {'content-type':'text/plain; charset=UTF-8','cache-control':'no-store','connection':'close'});
    res.end(valid && code ? 'Authorization received. You can close this tab.' : 'Authorization not completed.');
    if (valid) done(code);
  });
  const result = new Promise(resolve => { done = resolve; });
  try {
    await new Promise((resolve,reject) => {
      server.once('error',reject); server.listen(0,'127.0.0.1',resolve);
    });
    const redirect = 'http://127.0.0.1:' + server.address().port + '/oauth';
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({client_id,redirect_uri:redirect,response_type:'code',
      scope:'https://www.googleapis.com/auth/drive.appdata',state,
      code_challenge_method:'S256',code_challenge:createHash('sha256').update(codeVerifier).digest('base64url'),prompt:'select_account'});
    const browser = process.platform === 'win32' ? ['rundll32.exe',['url.dll,FileProtocolHandler',String(url)]]
      : process.platform === 'darwin' ? ['open',[String(url)]] : ['xdg-open',[String(url)]];
    await new Promise((resolve,reject) => {
      const process = spawn(browser[0],browser[1],{stdio:'ignore'});
      process.once('spawn',resolve);
      process.once('error',reject);
    });
    const timer = setTimeout(() => done(null),120000);
    const code = await result;
    clearTimeout(timer);
    if (!code) throw Error('Google consent was declined or timed out');
    const response = await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',
      body:new URLSearchParams({client_id,client_secret,code,redirect_uri:redirect,code_verifier:codeVerifier,grant_type:'authorization_code'}),
      signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw Error('Google token exchange failed ('+response.status+')');
    const token = (await response.json()).access_token;
    if (typeof token !== 'string' || !token) throw Error('Google returned no access token');
    return token;
  } finally { server.close(); }
}

function typeofClient(id) { return typeof id === 'string' && id.endsWith('.apps.googleusercontent.com'); }

async function main() {
  const [file] = process.argv.slice(2);
  if (!file) throw Error('Usage: node desktop/tools/drive-sync-smoke.cjs /path/to/desktop-oauth-client.json');
  const config = JSON.parse(await readFile(file,'utf8')).installed;
  if (!config) throw Error('Expected Google OAuth Desktop app configuration');
  const token = await authorize(config);
  const marker = randomUUID();
  const drive = sync.drive({fetch, getAccessToken:async () => token, filePrefix:'polish-trainer-smoke-v1-'});
  let durable = {clock:0,pending:[]};
  const save = async next => { durable = structuredClone(next); };
  // Two independent clients start from the same state and publish different answers.
  const key = device => 'smoke-' + device + '-' + marker;
  const journal = device => sync.queue({clock:0,pending:[]},{},{'plc-done':{sent:{[key(device)]:1}}},randomUUID());
  await Promise.all(['windows','android'].map(device => sync.synchronize(journal(device),drive,async () => {})));
  const {progress} = await sync.synchronize(durable,drive,save);
  if (!['windows','android'].every(device => progress['plc-done'].sent[key(device)] === 1))
    throw Error('Both smoke events were not visible yet; check Drive propagation before retrying');
  console.log('Google Drive round trip passed: both simulated devices’ answers survived.');
}

if (require.main === module) main().catch(err => { console.error(err.message); process.exitCode = 1; });
