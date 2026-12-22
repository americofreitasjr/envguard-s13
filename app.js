const VAPID = "BAitUm-8pgBFSQrIpjcN0D_FVt2tS826CtBKHupnbveUrWNKxQtSVa34OxVJJgMQ7_FMQpC3oKM6TCEN0TY9wbs";
const RP = "americofreitasjr.github.io";
// Retransmissor próprio (worker da Cloudflare): só aceita esta página.
const RELAY = "https://envguard-s13-relay.envguard.workers.dev/t/";
const send = async (topic, body) => {
  const r = await fetch(RELAY + topic, { method: 'POST', body });
  if (!r.ok) throw new Error('retransmissor: ' + r.status);
};
const log = (...a) => { document.getElementById('log').textContent += a.join(' ') + '\n'; };
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone) document.getElementById('instalar').hidden = false;
log('modo:', standalone ? 'app da Tela de Início' : 'navegador', '· passkey:', !!window.PublicKeyCredential, '· push:', 'PushManager' in window);

let reg;
navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.p) location.href = e.data.p; });
navigator.serviceWorker.register('sw.js').then(r => { reg = r; log('service worker ok'); }).catch(e => log('service worker falhou:', e));

document.getElementById('btn-parear').onclick = async () => {
  try {
    const code = document.getElementById('codigo').value.trim().toUpperCase();
    if (code.length !== 6) return log('digite os 6 caracteres');
    const perm = await Notification.requestPermission();
    log('permissão de aviso:', perm);
    if (perm !== 'granted') return;
    const r = reg || await navigator.serviceWorker.ready;
    const old = await r.pushManager.getSubscription();
    if (old) { await old.unsubscribe(); log('inscrição antiga removida'); }
    const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(VAPID) });
    log('inscrição de aviso ok');
    const ch = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('envguard-s13-parear:' + code));
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { id: RP, name: 'EnvGuard S13' },
      user: { id: new TextEncoder().encode('envguard-s13'), name: 'envguard-s13', displayName: 'EnvGuard S13' },
      challenge: ch, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      attestation: 'none', timeout: 120000 } });
    log('passkey criada');
    localStorage.setItem('cred', b64u(cred.rawId));
    const body = JSON.stringify({ sub: sub.toJSON(), reg: { id: cred.id, rawId: b64u(cred.rawId), type: cred.type,
      response: { clientDataJSON: b64u(cred.response.clientDataJSON), attestationObject: b64u(cred.response.attestationObject) } } });
    log('tamanho do pareamento:', body.length, 'bytes');
    await send('envguard-s13-' + code.toLowerCase(), body);
    log('pareamento enviado');
  } catch (e) { log('erro:', e.name, e.message); }
};

// O pedido chega de dois jeitos: na URL (?p=…) ou, como o iPhone abre o app
// pelo start_url e ignora a URL do aviso, guardado pelo service worker no
// Cache Storage ("pendente"), lido ao abrir e ao voltar para o app.
function show(req) {
  document.getElementById('pedido').hidden = false;
  document.getElementById('p-o').textContent = req.o;
  document.getElementById('p-h').textContent = req.h;
  document.getElementById('p-k').textContent = req.k;
  log('pedido recebido:', req.k);
  const done = () => caches.open('s13').then(c => c.delete('pendente'));
  document.getElementById('negar').onclick = () => { document.getElementById('pedido').hidden = true; done(); log('ignorado: nada foi enviado'); };
  document.getElementById('aprovar').onclick = async () => {
    try {
      const id = localStorage.getItem('cred');
      const a = await navigator.credentials.get({ publicKey: { challenge: unb64u(req.c), rpId: RP, userVerification: 'required', timeout: 120000,
        allowCredentials: id ? [{ type: 'public-key', id: unb64u(id) }] : [] } });
      const body = JSON.stringify({ id: a.id, rawId: b64u(a.rawId), type: a.type, response: {
        clientDataJSON: b64u(a.response.clientDataJSON), authenticatorData: b64u(a.response.authenticatorData),
        signature: b64u(a.response.signature), userHandle: a.response.userHandle ? b64u(a.response.userHandle) : null } });
      await send(req.r, body);
      log('assinatura enviada');
      document.getElementById('pedido').hidden = true;
      done();
    } catch (e) { log('erro:', e.name, e.message); }
  };
}
async function pending() {
  try {
    const r = await (await caches.open('s13')).match('pendente');
    if (r) show(await r.json());
  } catch (e) { log('pendente ilegível:', e.message); }
}
const p = new URLSearchParams(location.search).get('p');
if (p) { try { show(JSON.parse(decodeURIComponent(escape(atob(p))))); } catch (e) { log('pedido ilegível:', e.message); } }
else pending();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pending(); });
