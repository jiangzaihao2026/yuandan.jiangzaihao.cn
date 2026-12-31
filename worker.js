// Cloudflare serves matching assets directly. Revalidate the HTML entry on each visit.
export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const asset = await env.ASSETS.fetch(request);
    if (new URL(request.url).pathname !== "/") return asset;
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "no-cache");
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  },
};
