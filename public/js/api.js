async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Request failed. Please try again.');
  }
  return response;
}

export async function fetchComics() {
  return (await request('/api/comics')).json();
}

export async function deleteComic(id) {
  await request('/api/comics/' + encodeURIComponent(id), { method: 'DELETE' });
}

export async function uploadComic(body) {
  await request('/api/comics', { method: 'POST', body });
}
