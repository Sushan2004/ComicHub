// Centralize HTTP requests and convert failed responses into readable errors.
async function request(url, options) {
  // Wait for the server response using the caller’s method and body.
  const response = await fetch(url, options);
  // Treat responses outside the 200–299 range as failures.
  if (!response.ok) {
    // Try the API error format; tolerate an empty or non-JSON response.
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Request failed. Please try again.');
  }
  // Let each caller choose whether it needs to parse a response body.
  return response;
}

// Fetch and decode the library metadata array.
export async function fetchComics() {
  return (await request('/api/comics')).json();
}

// Encode the identifier as a URL path segment and request deletion.
export async function deleteComic(id) {
  await request('/api/comics/' + encodeURIComponent(id), { method: 'DELETE' });
}

// Send FormData; fetch supplies the multipart boundary automatically.
export async function uploadComic(body) {
  await request('/api/comics', { method: 'POST', body });
}
