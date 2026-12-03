// Encrypts sensitive auth payloads (login / change-password) so plaintext credentials
// are never exposed in browser network request payloads.

const SHARED_SECRET = 'OPPI_ANNUAL_AWARDS_2026_AUTH_PAYLOAD_KEY_V1';

const toBase64 = (bytes) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

// Deterministic fallback keystream (for rare non-HTTPS non-localhost origins where crypto.subtle is unavailable)
const xorFallbackEncrypt = (plainBytes) => {
  const secretBytes = new TextEncoder().encode(SHARED_SECRET);
  const nonce = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(nonce);
  } else {
    for (let i = 0; i < 16; i++) nonce[i] = Math.floor(Math.random() * 256);
  }
  const out = new Uint8Array(nonce.length + plainBytes.length);
  out.set(nonce, 0);
  let state = 0x5a;
  for (let i = 0; i < plainBytes.length; i++) {
    const k = (secretBytes[i % secretBytes.length] ^ nonce[i % nonce.length] ^ ((i * 31 + state) & 0xff)) & 0xff;
    out[nonce.length + i] = plainBytes[i] ^ k;
    state = (state + nonce[i % nonce.length] + 17) & 0xff;
  }
  return `v2:${toBase64(out)}`;
};

export const encryptAuthPayload = async (obj) => {
  const jsonStr = JSON.stringify(obj);
  const plainBytes = new TextEncoder().encode(jsonStr);

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const secretBytes = new TextEncoder().encode(SHARED_SECRET);
      const keyHash = await window.crypto.subtle.digest('SHA-256', secretBytes);
      const aesKey = await window.crypto.subtle.importKey(
        'raw',
        keyHash,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
      );
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const encryptedBuffer = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        aesKey,
        plainBytes
      );
      const encryptedBytes = new Uint8Array(encryptedBuffer);
      const combined = new Uint8Array(iv.length + encryptedBytes.length);
      combined.set(iv, 0);
      combined.set(encryptedBytes, iv.length);
      return `v1:${toBase64(combined)}`;
    } catch (err) {
      console.warn('WebCrypto AES-GCM failed, using fallback cipher:', err);
    }
  }

  return xorFallbackEncrypt(plainBytes);
};
