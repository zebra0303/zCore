/**
 * Lightweight reversible obfuscation utility to avoid casual plaintext display in browser storage.
 * @security NOT cryptographically secure. Never use this for passwords, secret keys, JWTs, or PII.
 */
export const obfuscate = (data: string): string => {
  try {
    const encoded = encodeURIComponent(data);
    let result = "";
    for (let i = 0; i < encoded.length; i++) {
      result += String.fromCharCode(encoded.charCodeAt(i) + 13); // Simple shift
    }
    return btoa(result);
  } catch {
    return "";
  }
};

/**
 * Deobfuscates data previously obfuscated with `obfuscate`.
 * Rejects malformed payloads whose shifted character codes underflow below 0.
 */
export const deobfuscate = (obfuscated: string): string => {
  try {
    const decoded = atob(obfuscated);
    let result = "";
    for (let i = 0; i < decoded.length; i++) {
      const shifted = decoded.charCodeAt(i) - 13;
      // Reject corrupted base64 payloads instead of wrapping negative char codes into Unicode garbage
      if (shifted < 0 || shifted > 127) {
        return "";
      }
      result += String.fromCharCode(shifted);
    }
    return decodeURIComponent(result);
  } catch {
    return "";
  }
};
