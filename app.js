const VAPID = "BNU636D70zHZwxmdDw4Dvh7vYf7Jqk45STpM2vgmLrBdqK3vklhe54AjTWDtbcvkGTgFT208K9rEIjz5NlUETkw";
const RP = "americofreitasjr.github.io";
const NTFY = "https://ntfy.sh/";
const log = (...a) => { document.getElementById('log').textContent += a.join(' ') + '\n'; };
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone) document.getElementById('instalar').hidden = false;
log('modo:', standalone ? 'app da Tela de Início' : 'navegador', '· passkey:', !!window.PublicKeyCredential, '· push:', 'PushManager' in window);

let reg;
navigator.serviceWorker.register('sw.js').then(r => { reg = r; log('service worker ok'); }).catch(e => log('service worker falhou:', e));

document.getElementById('btn-parear').onclick = async () => {
  try {
    const code = document.getElementById('codigo').value.trim().toUpperCase();
    if (code.length !== 6) return log('digite os 6 caracteres');
    const perm = await Notification.requestPermission();
    log('permissão de aviso:', perm);
    if (perm !== 'granted') return;
    const r = reg || await navigator.serviceWorker.ready;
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
    const res = await fetch(NTFY + 'envguard-s13-' + code.toLowerCase(), { method: 'POST', body });
    log('pareamento enviado:', res.status);
  } catch (e) { log('erro:', e.name, e.message); }
};

// The request comes in the URL (?p=…) when the notification is tapped.
const p = new URLSearchParams(location.search).get('p');
if (p) {
  try {
    const req = JSON.parse(decodeURIComponent(escape(atob(p))));
    document.getElementById('pedido').hidden = false;
    document.getElementById('p-o').textContent = req.o;
    document.getElementById('p-h').textContent = req.h;
    document.getElementById('p-k').textContent = req.k;
    document.getElementById('negar').onclick = () => { document.getElementById('pedido').hidden = true; log('ignorado: nada foi enviado'); };
    document.getElementById('aprovar').onclick = async () => {
      try {
        const id = localStorage.getItem('cred');
        const a = await navigator.credentials.get({ publicKey: { challenge: unb64u(req.c), rpId: RP, userVerification: 'required', timeout: 120000,
          allowCredentials: id ? [{ type: 'public-key', id: unb64u(id) }] : [] } });
        const body = JSON.stringify({ id: a.id, rawId: b64u(a.rawId), type: a.type, response: {
          clientDataJSON: b64u(a.response.clientDataJSON), authenticatorData: b64u(a.response.authenticatorData),
          signature: b64u(a.response.signature), userHandle: a.response.userHandle ? b64u(a.response.userHandle) : null } });
        const res = await fetch(NTFY + req.r, { method: 'POST', body });
        log('assinatura enviada:', res.status);
        document.getElementById('pedido').hidden = true;
      } catch (e) { log('erro:', e.name, e.message); }
    };
  } catch (e) { log('pedido ilegível:', e.message); }
}
