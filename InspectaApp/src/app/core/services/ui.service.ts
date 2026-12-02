import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';
import type { Observable } from 'rxjs';
import { firstValueFrom, isObservable } from 'rxjs';

type ColorToast = 'success' | 'danger' | 'warning' | 'medium';

const ICONOS: Record<ColorToast, string> = {
  success: 'checkmark-circle',
  danger: 'alert-circle',
  warning: 'warning',
  medium: 'information-circle',
};

/** Ayudas de interfaz: ion-toast, ion-loading e ion-alert. */
@Injectable({ providedIn: 'root' })
export class UiService {
  private readonly toastCtrl = inject(ToastController);
  private readonly loadingCtrl = inject(LoadingController);
  private readonly alertCtrl = inject(AlertController);

  async toast(mensaje: string, color: ColorToast = 'success', duracion = 2500): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      color,
      duration: duracion,
      position: 'bottom',
      icon: ICONOS[color],
      buttons: [{ icon: 'close', role: 'cancel' }],
    });
    await toast.present();
  }

  /** Muestra un ion-loading mientras se resuelve la tarea. */
  async conCarga<T>(mensaje: string, tarea: Observable<T> | Promise<T>): Promise<T> {
    const loading = await this.loadingCtrl.create({ message: mensaje, spinner: 'crescent' });
    await loading.present();
    try {
      return await (isObservable(tarea) ? firstValueFrom(tarea) : tarea);
    } finally {
      await loading.dismiss();
    }
  }

  async alerta(titulo: string, mensaje: string): Promise<void> {
    const alert = await this.alertCtrl.create({ header: titulo, message: mensaje, buttons: ['Aceptar'] });
    await alert.present();
    await alert.onDidDismiss();
  }

  /** ion-alert de confirmación. Devuelve true si el usuario acepta. */
  async confirmar(titulo: string, mensaje: string, textoAceptar = 'Aceptar', peligroso = false): Promise<boolean> {
    const alert = await this.alertCtrl.create({
      header: titulo,
      message: mensaje,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: textoAceptar, role: 'confirm', cssClass: peligroso ? 'alerta-boton-peligro' : '' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  /** Mensaje legible a partir de un error HTTP del backend. */
  mensajeError(error: unknown, porDefecto = 'Ocurrió un error inesperado'): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No se pudo conectar con el servidor. Verifica tu conexión a internet.';
      }
      const mensaje = (error.error as { mensaje?: string } | null)?.mensaje;
      return mensaje ?? porDefecto;
    }
    return porDefecto;
  }
}
