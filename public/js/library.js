// Import library API operations and the shared PDF rendering helper.
import { fetchComics, deleteComic } from './api.js';
import { drawPage } from './pdf.js';

// Build the library view inside the supplied application container.
export async function home(app) {
  // Load the latest library before rendering it.
  const comics = await fetchComics();
  // Show upload guidance when the library is empty.
  if (!comics.length) {
    app.innerHTML = '<main><div class="empty">No comics yet. Click Upload PDF to add one.</div></main>';
    return;
  }
  // Create the grid that will hold the comic cards.
  app.innerHTML = '<main><h2>Library</h2><div class="grid" id="grid"></div></main>';
  const grid = document.getElementById('grid');
  // Build one linked cover, title, and delete action per comic.
  for (const c of comics) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<a class="cover" href="#/read/${c.id}"><canvas></canvas></a><h3></h3><button class="del">Delete</button>`;
    // Use textContent so a comic title cannot inject HTML.
    card.querySelector('h3').textContent = c.title;
    // Ask before deleting, then refresh the library after the server succeeds.
    card.querySelector('.del').onclick = async () => {
      if (!confirm('Delete ' + c.title + '?')) return;
      await deleteComic(c.id);
      await home(app);
    };
    // Attach the card before its cover finishes rendering.
    grid.appendChild(card);
    // Load page one as the cover; covers are not yet stored separately.
    pdfjsLib.getDocument('/files/' + c.file).promise
      // Draw a 340-pixel-wide cover, adjusted for screen density by drawPage.
      .then((pdf) => drawPage(pdf, 1, card.querySelector('canvas'), 340))
      // Leave the placeholder visible if this cover cannot be rendered.
      .catch(() => {});
  }
}

