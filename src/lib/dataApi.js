// Persists a JSON file into public/data via the dev-only write endpoint.
// Throws if the endpoint isn't available (e.g. in a production build), which
// the Editor uses to trigger its download fallback.
export async function writeFile(relPath, data) {
  const res = await fetch("/api/write", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: relPath, data }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json()).error || "";
    } catch {
      detail = `HTTP ${res.status}`;
    }
    throw new Error(detail || `write failed (${res.status})`);
  }
  return res.json();
}

// Browser download of a JSON file (fallback when the write endpoint is absent).
export function downloadJson(relPath, data) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = relPath.split("/").pop();
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
