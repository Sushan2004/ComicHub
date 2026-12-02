import { fetchComics } from './api.js';
import { drawPage } from './pdf.js';

export async function reader(app, id) {
  const comics = await fetchComics();
  const c = comics.find((x) => x.id === id);
  if (!c) return (location.hash = '#/');
  app.innerHTML = `<div class="reader-bar"><a href="#/">Back</a><span class="title"></span><span class="count"></span></div><div id="pages"></div>`;
  app.querySelector('.title').textContent = c.title;
  const count = app.querySelector('.count');
  const box = document.getElementById('pages');

  const pdf = await pdfjsLib.getDocument('/files/' + c.file).promise;
  const first = await pdf.getPage(1);
  const v = first.getViewport({ scale: 1 });
  const ratio = v.height / v.width;
  const width = Math.min(820, window.innerWidth);
  const rendered = new Set();

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const n = Number(e.target.dataset.n);
      if (e.isIntersecting) {
        count.textContent = n + ' / ' + pdf.numPages;
        if (!rendered.has(n)) {
          rendered.add(n);
          drawPage(pdf, n, e.target.querySelector('canvas'), width);
        }
      }
    }
  }, { rootMargin: '1200px 0px' });

  for (let n = 1; n <= pdf.numPages; n++) {
    const div = document.createElement('div');
    div.className = 'page';
    div.dataset.n = n;
    div.style.aspectRatio = '1 / ' + ratio;
    div.innerHTML = '<canvas></canvas>';
    box.appendChild(div);
    io.observe(div);
  }
}

