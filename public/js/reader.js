// Import comic metadata retrieval and the shared canvas renderer.
import { fetchComics } from './api.js';
import { drawPage } from './pdf.js';

// Open the selected comic in a vertical scrolling reader.
export async function reader(app, id) {
  // Find the requested comic in the current library.
  const comics = await fetchComics();
  const c = comics.find((x) => x.id === id);
  // Return to the library if the comic was deleted or the link is invalid.
  if (!c) return (location.hash = '#/');
  // Create the reader toolbar and the container for page placeholders.
  app.innerHTML = `<div class="reader-bar"><a href="#/">Back</a><span class="title"></span><span class="count"></span></div><div id="pages"></div>`;
  // Insert the title as plain text.
  app.querySelector('.title').textContent = c.title;
  // Keep references to the page indicator and scroll content.
  const count = app.querySelector('.count');
  const box = document.getElementById('pages');

  // Load the PDF from the prototype’s local file endpoint.
  const pdf = await pdfjsLib.getDocument('/files/' + c.file).promise;
  // Use the first page’s proportions for all initial page placeholders.
  const first = await pdf.getPage(1);
  const v = first.getViewport({ scale: 1 });
  const ratio = v.height / v.width;
  // Limit the reading width to 820 pixels or the screen width, whichever is smaller.
  const width = Math.min(820, window.innerWidth);
  // Remember pages already scheduled; their canvases remain allocated after scrolling away.
  const rendered = new Set();

  // Observe placeholders to render pages near the viewport instead of all pages at startup.
  const io = new IntersectionObserver((entries) => {
    // Process each placeholder whose intersection state changed.
    for (const e of entries) {
      // Read the one-based PDF page number stored on the placeholder.
      const n = Number(e.target.dataset.n);
      // Only render pages entering the observed area.
      if (e.isIntersecting) {
        // Show the intersecting page number; the preload margin can include offscreen pages.
        count.textContent = n + ' / ' + pdf.numPages;
        // Schedule each canvas only once as the user scrolls.
        if (!rendered.has(n)) {
          rendered.add(n);
          drawPage(pdf, n, e.target.querySelector('canvas'), width);
        }
      }
    }
  // Preload within 1200 pixels above and below the visible viewport.
  }, { rootMargin: '1200px 0px' });

  // Create lightweight placeholders for all PDF pages to establish the scroll height.
  for (let n = 1; n <= pdf.numPages; n++) {
    const div = document.createElement('div');
    div.className = 'page';
    // Associate this DOM element with its PDF page number.
    div.dataset.n = n;
    // Reserve vertical space before drawing the page.
    div.style.aspectRatio = '1 / ' + ratio;
    // Give each page its own initially empty canvas.
    div.innerHTML = '<canvas></canvas>';
    box.appendChild(div);
    // Register this placeholder for nearby-page rendering.
    io.observe(div);
  }
}

