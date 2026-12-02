import { Component, inject, signal } from '@angular/core';
import type { NgForm } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonInputPasswordToggle, IonNote, IonText } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { clipboardOutline, logInOutline } from 'ionicons/icons';

import { AuthService } from '../../core/services/auth.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  imports: [FormsModule, IonContent, IonInput, IonInputPasswordToggle, IonButton, IonIcon, IonText, IonNote],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);

  readonly correo = signal('');
  readonly password = signal('');
  readonly enviando = signal(false);

  constructor() {
    addIcons({ clipboardOutline, logInOutline });
  }

  async ingresar(form: NgForm): Promise<void> {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    try {
      const respuesta = await this.ui.conCarga(
        'Iniciando sesión...',
        this.auth.login({ correo: this.correo().trim(), password: this.password() }),
      );
      form.resetForm();
      await this.router.navigateByUrl('/inspecciones', { replaceUrl: true });
      await this.ui.toast(`Bienvenido, ${respuesta.usuario.nombreCompleto}`);
    } catch (error) {
      await this.ui.toast(this.ui.mensajeError(error, 'No se pudo iniciar sesión'), 'danger');
    } finally {
      this.enviando.set(false);
    }
  }
}
