/**
 * Téléchargement qui survit aux coupures : réseau mobile faible, tunnel,
 * passage du Wi-Fi à la 4G. Ce qui est déjà arrivé est gardé ; on ne demande
 * que la suite, et on réessaie tant que la page est ouverte.
 */

/** Sans un seul octet pendant ce temps, la connexion est tenue pour morte. */
const STALL = 15000;

/** État du réseau, lu par l'écran de chargement. */
export const link = { down: 0, onChange: () => {} };

const pause = (ms: number) => new Promise<void>((done) => {
  const end = () => { clearTimeout(t); window.removeEventListener("online", end); done(); };
  const t = window.setTimeout(end, ms);
  window.addEventListener("online", end); // le réseau revient : inutile d'attendre
});

export async function download(url: string): Promise<Blob> {
  let parts: BlobPart[] = [], got = 0, tag: string | null = null, troubled = false;
  const mark = (on: boolean) => { if (on !== troubled) { troubled = on; link.down += on ? 1 : -1; link.onChange(); } };
  for (let wait = 1000; ; wait = Math.min(wait * 2, 5000)) {
    const stop = new AbortController();
    let timer = 0;
    const alive = () => { clearTimeout(timer); timer = window.setTimeout(() => stop.abort(), STALL); };
    try {
      alive();
      const res = await fetch(url, { signal: stop.signal, ...(got && { headers: { Range: `bytes=${got}-` } }) });
      // absent ou interdit : insister n'y changera rien
      if (res.status >= 400 && res.status < 500 && ![408, 416, 425, 429].includes(res.status)) { mark(false); throw new Gone(`${url} : ${res.status}`); }
      // le serveur flanche : ce qui est arrivé reste bon
      if (res.status >= 500 || res.status === 429 || res.status === 408) throw new Error(`${url} : ${res.status}`);
      // Vercel compresse le modèle en route (empreinte « W/… »), jamais une suite :
      // on compte en octets décompressés, les deux se raccordent donc exactement
      const seen = res.headers.get("etag")?.replace(/^W\//, "") ?? null, packed = res.headers.has("content-encoding");
      const same = res.status === 206 && !packed && tag !== null && seen === tag;
      // fichier entier, ou remplacé entre-temps par une nouvelle version
      if (!same) { parts = []; got = 0; }
      if (!res.ok || !res.body || (res.status === 206 && !same)) throw new Error(`${url} : ${res.status}`);
      const size = packed ? 0 : Number(res.headers.get("content-length")) + got;
      tag = seen;
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        alive(); mark(false);
        wait = 500; // ça avance : on repartira vite
      }
      if (size && got < size) throw new Error(`${url} : ${got} octets sur ${size}`);
      return new Blob(parts, { type: res.headers.get("content-type") ?? "" });
    } catch (err) {
      if (err instanceof Gone) throw err;
      if (!tag) { parts = []; got = 0; }
      console.warn("Téléchargement interrompu, on reprend :", err);
      mark(true);
    } finally {
      clearTimeout(timer);
    }
    await pause(wait);
  }
}

class Gone extends Error {}
