// Import the views and upload API used by the application entry point.
import { home } from './library.js';
import { reader } from './reader.js';
import { uploadComic } from './api.js';
import { countPages } from './pdf.js';

// Keep references to the view container and native upload dialog.
const app = document.getElementById('app');
const dlg = document.getElementById('dlg');

// Select a view from the URL fragment without reloading the whole document.
async function route() {
  // Capture a comic ID from #/read/:id; other fragments show the library.
  const m = location.hash.match(/^#\/read\/(.+)$/);
  // Start each view at the top of the page.
  window.scrollTo(0, 0);
  try {
    // Wait for the selected view so loading failures reach this catch block.
    await (m ? reader(app, m[1]) : home(app));
  } catch (error) {
    // Display error text safely without interpreting it as HTML.
    app.textContent = error.message;
  }
}

// Open the upload dialog from the header.
document.getElementById('addBtn').onclick = () => dlg.showModal();
// Close the dialog without submitting its form.
document.getElementById('cancel').onclick = () => dlg.close();
// Handle uploads in JavaScript so the page does not navigate away.
document.getElementById('form').onsubmit = async (e) => {
  // Stop the browser’s normal form submission.
  e.preventDefault();
  // Show upload activity and prevent duplicate submissions.
  const btn = document.getElementById('send');
  btn.textContent = 'Uploading';
  btn.disabled = true;
  try {
    // Package the named form inputs, including the PDF, as multipart data.
    const body = new FormData(e.target);
    // Parse the selected PDF before sending it and include its page count as metadata.
    btn.textContent = 'Reading PDF';
    body.set('pageCount', String(await countPages(body.get('pdf'))));
    btn.textContent = 'Uploading';
    await uploadComic(body);
    // Clear the completed form, close it, and refresh the current view.
    e.target.reset();
    dlg.close();
    await route();
  } catch (error) {
    // Explain upload failures while leaving the form available for retry.
    alert(error.message);
  // Restore the button whether the upload succeeds or fails.
  } finally {
    btn.textContent = 'Upload';
    btn.disabled = false;
  }
};

// Handle navigation through links and the browser back/forward buttons.
window.addEventListener('hashchange', route);
// Render the initial view when this module loads.
route();
