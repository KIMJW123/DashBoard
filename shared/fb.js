import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js';
import { initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-app-check.js';
import { getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, addDoc } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-ai.js';
import { firebaseConfig, ALLOWED_EMAILS, GEMINI_MODEL, APPCHECK_SITE_KEY, APPCHECK_PROVIDER } from '../firebase-config.js';

const $ = id => document.getElementById(id);
if (!$('login')) {
  const st = document.createElement('style');
  st.textContent = '#login{position:fixed;inset:0;background:var(--bg);color:var(--ink);z-index:50;font-family:inherit}#login[hidden]{display:none}#login .lg{max-width:340px;margin:20vh auto 0;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px}#login h2{font-size:18px;margin:0 0 8px}#login p{color:var(--sub);font-size:14px}';
  document.head.append(st);
  const d = document.createElement('div');
  d.id = 'login'; d.hidden = true;
  d.innerHTML = '<div class="lg"><h2>우리 대시보드</h2><p id="loginMsg">두 사람의 Google 계정으로 로그인해 주세요.</p><button id="loginBtn" style="padding:10px 18px;font-weight:600;border:1px solid var(--line);background:var(--card);border-radius:10px;cursor:pointer;color:inherit">Google로 로그인</button></div>';
  document.body.append(d);
}
const login = $('login'), msg = $('loginMsg');

if (firebaseConfig.apiKey === 'YOUR_API_KEY') {
  window.__fbResolve(null);
  login.hidden = true;
} else {
  const app = initializeApp(firebaseConfig);
  if (APPCHECK_SITE_KEY) {
    if (location.hostname === 'localhost') self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    initializeAppCheck(app, { provider: APPCHECK_PROVIDER === 'v3' ? new ReCaptchaV3Provider(APPCHECK_SITE_KEY) : new ReCaptchaEnterpriseProvider(APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
  }
  const auth = getAuth(app);
  const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  const ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true });
  const model = getGenerativeModel(ai, { model: GEMINI_MODEL, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });

  // Firestore 모듈형 API 를 앱이 쓰는 형태(db.collection / db.doc)로 감싸요.
  const wrapDoc = d => ({ id: d.id, exists: d.exists(), data: () => d.data() });
  const db = {
    collection: n => ({
      onSnapshot: (ok, err) => onSnapshot(collection(fs, n), { includeMetadataChanges: true }, ok, err),
      add: d => addDoc(collection(fs, n), d),
    }),
    doc: p => ({
      onSnapshot: (ok, err) => onSnapshot(doc(fs, p), s => ok(wrapDoc(s)), err),
      set: d => setDoc(doc(fs, p), d),
      update: d => updateDoc(doc(fs, p), d),
      delete: () => deleteDoc(doc(fs, p)),
    }),
  };

  const toB64 = blob => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
  const sample = {
    limits: async () => ({ images: true }),
    json: async (prompt, { images = [] } = {}) => {
      const parts = [{ text: prompt }];
      for (const b of images) parts.push({ inlineData: { mimeType: b.type || 'image/jpeg', data: await toB64(b) } });
      try {
        const res = await model.generateContent(parts);
        return JSON.parse(res.response.text());
      } catch (e) {
        if (/429|quota|RESOURCE_EXHAUSTED/i.test(String(e?.message))) { const x = new Error('rate'); x.code = 'rate_limited'; throw x; }
        throw e;
      }
    },
  };

  window.fbSignOut = () => signOut(auth).then(() => location.reload());
  $('loginBtn').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => { msg.textContent = '로그인하지 못했어요: ' + (e.code || e.message); });
  const lgForm = $('lgForm');
  if (lgForm) lgForm.onsubmit = e => {
    e.preventDefault();
    msg.textContent = '로그인 중…';
    signInWithEmailAndPassword(auth, $('lgEmail').value.trim(), $('lgPw').value)
      .catch(err => { msg.textContent = /invalid|wrong|user-not-found|credential/i.test(err.code || '') ? '이메일이나 비밀번호가 맞지 않아요.' : '로그인하지 못했어요: ' + (err.code || err.message); });
  };
  let done = false;
  onAuthStateChanged(auth, user => {
    if (!user) { login.hidden = false; return; }
    const ok = !ALLOWED_EMAILS.length || ALLOWED_EMAILS.map(s => s.toLowerCase()).includes((user.email || '').toLowerCase());
    if (!ok) { msg.textContent = `${user.email} 계정은 이 가계부를 쓸 수 없어요. 다른 계정으로 로그인해 주세요.`; login.hidden = false; signOut(auth); return; }
    login.hidden = true;
    if (!done) { done = true; window.__fbResolve({ db, sample, user: { email: user.email } }); }
  });
}
