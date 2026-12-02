pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

export async function drawPage(pdf, num, canvas, width) {
  const page = await pdf.getPage(num);
  const base = page.getViewport({ scale: 1 });
  const scale = (width * (window.devicePixelRatio || 1)) / base.width;
  const vp = page.getViewport({ scale });
  canvas.width = vp.width;
  canvas.height = vp.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
}

