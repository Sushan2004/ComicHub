import { fetchComics, deleteComic } from './api.js';
import { drawPage } from './pdf.js';

export async function home(app) {
  const comics = await fetchComics();
  if (!comics.length) {
    app.innerHTML = '<main><div class="empty">No comics yet. Click Upload PDF to add one.</div></main>';
    return;
  }
  app.innerHTML = '<main><h2>Library</h2><div class="grid" id="grid"></div></main>';
  const grid = document.getElementById('grid');
  for (const c of comics) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<a class="cover" href="#/read/${c.id}"><canvas></canvas></a><h3></h3><button class="del">Delete</button>`;
    card.querySelector('h3').textContent = c.title;
    card.querySelector('.del').onclick = async () => {
      if (!confirm('Delete ' + c.title + '?')) return;
      await deleteComic(c.id);
      await home(app);
    };
    grid.appendChild(card);
    pdfjsLib.getDocument('/files/' + c.file).promise
      .then((pdf) => drawPage(pdf, 1, card.querySelector('canvas'), 340))
      .catch(() => {});
  }
}

