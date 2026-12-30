// Cloudflare Pages keeps the save cookie on the game's own origin.
export async function onRequestPost({ request, env }) {
  const headers = new Headers()
  for (const name of ['cookie', 'content-type', 'x-haven']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  return fetch(new URL(new URL(request.url).pathname, env.API_ORIGIN), {
    method: 'POST',
    headers,
    body: request.body,
    redirect: 'manual',
  })
}
