import { environment } from '../../../environments/environment';

/**
 * Origen del backend configurado para la app. Se deriva de apiUrl para que el
 * QR de emergencia apunte siempre al mismo backend que emitió el token
 * (dev -> bigback-dev, prod -> bigback).
 */
export function getBackendOrigin(): string {
  try {
    return new URL(environment.apiUrl).origin;
  } catch {
    return environment.apiUrl.replace(/\/api\/v2\/?$/, '');
  }
}

/**
 * URL pública que abre la ficha de emergencia del paciente en Odoo:
 *   <origen-backend>/patient/sync/<qr_secure_token>
 * Devuelve null si todavía no hay token sincronizado con el backend.
 */
export function buildPatientCardUrl(qrSecureToken?: string): string | null {
  const token = qrSecureToken?.trim();
  if (!token) return null;
  return `${getBackendOrigin()}/patient/sync/${encodeURIComponent(token)}`;
}
