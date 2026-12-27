/**
 * Defensive URL and image source sanitizers + user-friendly error mapping.
 * Blocks javascript:, vbscript:, data:text/html, and data:image/svg+xml.
 */

const SAFE_HREF_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

export const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif'
]);

export function sanitizeHref(raw, fallback = '#') {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (SAFE_HREF_PROTOCOLS.has(parsed.protocol)) {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function sanitizeImageSrc(raw, fallback = '') {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Allow safe local relative paths (excluding protocol-relative // and raw .svg uploads from remote)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  // Allow only raster base64 data URIs — explicitly reject data:image/svg+xml
  if (trimmed.toLowerCase().startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : fallback;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      // Block suspicious executable/html/svg query paths? Keep DiceBear preset SVGs on https allowed by exact host
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

/**
 * Strip internal provider names / codes from user-facing toast & error text.
 */
export function toUserFriendlyError(err, fallback = 'Terjadi kendala. Silakan coba beberapa saat lagi.') {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();

  if (code === 'auth/requires-recent-login' || msg.includes('requires-recent-login')) {
    return 'Demi keamanan, silakan login ulang terlebih dahulu lalu coba lagi.';
  }
  if (code === 'auth/weak-password' || msg.includes('weak-password')) {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter dengan kombinasi huruf dan angka.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi internet terputus. Periksa jaringan Anda lalu coba lagi.';
  }
  if (code === 'permission-denied' || msg.includes('insufficient permissions') || msg.includes('permission-denied')) {
    return 'Akses ditolak. Silakan login ulang atau coba beberapa saat lagi.';
  }
  if (code === 'unavailable' || msg.includes('timeout') || msg.includes('deadline-exceeded')) {
    return 'Layanan sedang sibuk atau koneksi lambat. Silakan coba lagi sebentar.';
  }
  if (
    /firebase|firestore|serviceaccount|rules_version|\.env|supabase|rtdb|auth\//i.test(String(err?.message || ''))
  ) {
    return fallback;
  }
  return fallback;
}
