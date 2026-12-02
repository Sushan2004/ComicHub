// Use the worker matching the pdf.js version loaded in index.html.
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Render a single PDF page into a canvas at the requested display width.
export async function drawPage(pdf, num, canvas, width) {
  // PDF page numbering starts at one.
  const page = await pdf.getPage(num);
  // Measure the page at its original scale.
  const base = page.getViewport({ scale: 1 });
  // Include device pixel density so canvases stay sharp on high-resolution screens.
  const scale = (width * (window.devicePixelRatio || 1)) / base.width;
  // Calculate the pixel dimensions for this rendering scale.
  const vp = page.getViewport({ scale });
  // Size the canvas bitmap; CSS controls its displayed size.
  canvas.width = vp.width;
  canvas.height = vp.height;
  // Resolve after pdf.js finishes drawing into the two-dimensional canvas.
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
}

// Count pages before uploading, using the same pdf.js parser as the reader.
export async function countPages(file) {
  const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    return pdf.numPages;
  } finally {
    // Release the parsing worker and document even if the PDF cannot be opened.
    await task.destroy();
  }
}
