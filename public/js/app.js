import { home } from './library.js';
import { reader } from './reader.js';
import { uploadComic } from './api.js';

const app = document.getElementById('app');
const dlg = document.getElementById('dlg');

async function route() {
  const m = location.hash.match(/^#\/read\/(.+)$/);
  window.scrollTo(0, 0);
  try {
    await (m ? reader(app, m[1]) : home(app));
  } catch (error) {
    app.textContent = error.message;
  }
}

document.getElementById('addBtn').onclick = () => dlg.showModal();
document.getElementById('cancel').onclick = () => dlg.close();
document.getElementById('form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = document.getElementById('send');
  btn.textContent = 'Uploading';
  btn.disabled = true;
  try {
    await uploadComic(new FormData(e.target));
    e.target.reset();
    dlg.close();
    await route();
  } catch (error) {
    alert(error.message);
  } finally {
    btn.textContent = 'Upload';
    btn.disabled = false;
  }
};

window.addEventListener('hashchange', route);
route();
