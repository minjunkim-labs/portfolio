// The check of the web-deploy case on this very site: are the files that this visitor got the ones that the build made?
// The build wrote down the hash of every file (see astro.config.mjs).
export const sha256 = async (data: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", data));
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const get = async (path: string) => {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return response;
};

export function wireSiteCheck(button: HTMLButtonElement, result: HTMLElement) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "이 페이지의 파일을 다시 받아 비교하는 중입니다.";
    try {
      const manifest: Record<string, string> = await (await get("/build-hashes.json")).json();
      const used = performance.getEntriesByType("resource").map((e) => new URL(e.name)).filter((u) => u.origin === location.origin).map((u) => u.pathname);
      // Cloudflare adds /cdn-cgi/ files itself. Any other file that the list lacks comes from another build, so it counts as wrong.
      const paths = [...new Set([location.pathname, ...used])].filter((p) => p !== "/build-hashes.json" && !p.startsWith("/cdn-cgi/"));
      const wrong: string[] = [];
      for (const path of paths) if (!manifest[path] || hex(await sha256(await (await get(path)).arrayBuffer())) !== manifest[path]) wrong.push(path);
      result.textContent = wrong.length
        ? `파일 ${paths.length}개 중 ${wrong.length}개가 지금 배포된 빌드의 것이 아닙니다: ${wrong.join(", ")}`
        : `이 페이지가 쓰는 파일 ${paths.length}개를 다시 받았고, 모두 빌드할 때 적어 둔 해시와 같습니다.`;
    } catch (error) {
      result.textContent = "비교하지 못했습니다. 파일을 다시 받다가 실패했습니다.";
      console.warn(error);
    }
    button.disabled = false;
  });
}
