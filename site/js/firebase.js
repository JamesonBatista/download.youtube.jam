// Firebase do projeto (Hosting + SDK). Sem login/cadastro: o app inicializa o SDK e segue livre.
// A configuracao web do Firebase e publica por definicao; o acesso e protegido pelas regras do projeto.
export const firebaseConfig = {
  apiKey: 'AIzaSyD5WeL2dg0ouKJNPEnyCpzClwRCi3f81p8',
  authDomain: 'yout-download-jam.firebaseapp.com',
  projectId: 'yout-download-jam',
  storageBucket: 'yout-download-jam.firebasestorage.app',
  messagingSenderId: '627698371422',
  appId: '1:627698371422:web:57f9f55035853c5345ddcf',
};

const SDK_VERSION = '11.0.2';

// Carrega o SDK sob demanda e nunca derruba o site: offline ou bloqueado, devolve null.
export async function initFirebase({ importer = (url) => import(url) } = {}) {
  try {
    const { initializeApp, getApps } = await importer(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`);
    const existing = getApps();
    return existing.length ? existing[0] : initializeApp(firebaseConfig);
  } catch {
    return null;
  }
}
