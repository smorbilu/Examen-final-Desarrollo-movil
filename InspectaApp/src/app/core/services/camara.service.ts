import { Injectable } from '@angular/core';
import { Camera, CameraErrorCode, EncodingType } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

import type { FotoEvidencia } from '../models/inspeccion.model';

export class PermisoCamaraDenegadoError extends Error {
  constructor() {
    super('Permiso de cámara denegado');
  }
}

/** Parámetros de optimización: JPEG al 60 % y máximo 1280 px por lado. */
const CALIDAD = 60;
const ANCHO_MAX = 1280;
const ALTO_MAX = 1280;

@Injectable({ providedIn: 'root' })
export class CamaraService {
  /**
   * Abre la cámara del dispositivo y devuelve la foto capturada.
   * Devuelve null si el usuario cancela. Lanza PermisoCamaraDenegadoError si no hay permiso.
   */
  async tomarFoto(): Promise<FotoEvidencia | null> {
    await this.asegurarPermiso();

    try {
      const resultado = await Camera.takePhoto({
        quality: CALIDAD,
        targetWidth: ANCHO_MAX,
        targetHeight: ALTO_MAX,
        encodingType: EncodingType.JPEG,
        correctOrientation: true,
        saveToGallery: false,
        editable: 'no',
      });

      const webPath =
        resultado.webPath ?? (resultado.thumbnail ? `data:image/jpeg;base64,${resultado.thumbnail}` : null);
      if (!webPath) throw new Error('La cámara no devolvió la imagen');
      return { webPath, formato: 'jpeg' };
    } catch (error) {
      if (esCancelacion(error)) return null;
      if (codigoError(error) === CameraErrorCode.CameraPermissionDenied) throw new PermisoCamaraDenegadoError();
      throw error;
    }
  }

  /** Verifica el permiso de cámara y, si hace falta, lo solicita al usuario. */
  private async asegurarPermiso(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return; // en el navegador el permiso lo pide el propio navegador

    let estado = await Camera.checkPermissions();
    if (estado.camera !== 'granted' && estado.camera !== 'limited') {
      estado = await Camera.requestPermissions({ permissions: ['camera'] });
    }
    if (estado.camera !== 'granted' && estado.camera !== 'limited') {
      throw new PermisoCamaraDenegadoError();
    }
  }
}

function codigoError(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

function esCancelacion(error: unknown): boolean {
  const mensaje = String((error as { message?: string } | null)?.message ?? '').toLowerCase();
  return codigoError(error) === CameraErrorCode.TakePhotoCancelled || mensaje.includes('cancel');
}
