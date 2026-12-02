import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import type { NgForm } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logOutOutline, mailOutline, saveOutline } from 'ionicons/icons';

import { AuthService } from '../../core/services/auth.service';
import { PerfilService } from '../../core/services/perfil.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonButton,
    IonIcon,
    IonText,
  ],
})
export class PerfilPage implements OnInit {
  private readonly perfilService = inject(PerfilService);
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);

  readonly correo = signal('');
  readonly nombreCompleto = signal('');
  readonly telefono = signal('');
  readonly cargo = signal('');
  readonly zonaAsignada = signal('');
  readonly cargado = signal(false);
  readonly guardando = signal(false);

  constructor() {
    addIcons({ logOutOutline, mailOutline, saveOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      const perfil = await this.ui.conCarga('Cargando perfil...', this.perfilService.obtener());
      this.correo.set(perfil.correo);
      this.nombreCompleto.set(perfil.nombreCompleto);
      this.telefono.set(perfil.telefono);
      this.cargo.set(perfil.cargo);
      this.zonaAsignada.set(perfil.zonaAsignada);
      this.cargado.set(true);
    } catch (error) {
      await this.ui.toast(this.ui.mensajeError(error, 'No se pudo cargar el perfil'), 'danger');
    }
  }

  async guardar(form: NgForm): Promise<void> {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    try {
      const perfil = await this.ui.conCarga(
        'Guardando cambios...',
        this.perfilService.actualizar({
          nombreCompleto: this.nombreCompleto().trim(),
          telefono: this.telefono().trim(),
          cargo: this.cargo().trim(),
          zonaAsignada: this.zonaAsignada().trim(),
        }),
      );
      await this.auth.actualizarUsuario(perfil); // refresca el nombre en la barra superior
      form.control.markAsPristine();
      await this.ui.toast('Perfil actualizado correctamente');
    } catch (error) {
      await this.ui.toast(this.ui.mensajeError(error, 'No se pudo actualizar el perfil'), 'danger');
    } finally {
      this.guardando.set(false);
    }
  }

  async cerrarSesion(): Promise<void> {
    if (await this.ui.confirmar('Cerrar sesión', '¿Deseas cerrar tu sesión?', 'Cerrar sesión')) {
      await this.auth.cerrarSesion();
    }
  }
}
