import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonRow,
  IonSpinner,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, trashOutline } from 'ionicons/icons';

import type { Inspeccion } from '../../core/models/inspeccion.model';
import { colorEstado, colorSeveridad, etiquetaEstado, etiquetaSeveridad } from '../../core/models/inspeccion.model';
import { InspeccionesService } from '../../core/services/inspecciones.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-inspeccion-detalle',
  templateUrl: './inspeccion-detalle.page.html',
  styleUrls: ['./inspeccion-detalle.page.scss'],
  imports: [
    DatePipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonChip,
    IonGrid,
    IonRow,
    IonCol,
    IonModal,
    IonSpinner,
  ],
})
export class InspeccionDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly nav = inject(NavController);
  private readonly inspeccionesService = inject(InspeccionesService);
  private readonly ui = inject(UiService);

  readonly inspeccion = signal<Inspeccion | null>(null);
  readonly cargando = signal(true);
  /** URL de la fotografía abierta en el ion-modal (null = cerrado). */
  readonly fotoAmpliada = signal<string | null>(null);

  readonly colorEstado = colorEstado;
  readonly colorSeveridad = colorSeveridad;
  readonly etiquetaEstado = etiquetaEstado;
  readonly etiquetaSeveridad = etiquetaSeveridad;

  constructor() {
    addIcons({ closeOutline, trashOutline });
  }

  ngOnInit(): void {
    // Parámetro de ruta: /inspecciones/:id
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      void this.volverAlListado('La inspección solicitada no existe');
      return;
    }

    this.inspeccionesService.obtener(id).subscribe({
      next: (inspeccion) => {
        this.inspeccion.set(inspeccion);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        const noExiste = error instanceof HttpErrorResponse && [403, 404].includes(error.status);
        void this.volverAlListado(
          noExiste
            ? this.ui.mensajeError(error, 'La inspección solicitada no existe')
            : this.ui.mensajeError(error, 'No se pudo cargar la inspección'),
        );
      },
    });
  }

  ampliar(url: string): void {
    this.fotoAmpliada.set(url);
  }

  cerrarFoto(): void {
    this.fotoAmpliada.set(null);
  }

  async eliminar(): Promise<void> {
    const inspeccion = this.inspeccion();
    if (!inspeccion) return;

    const confirmado = await this.ui.confirmar(
      'Eliminar inspección',
      `¿Seguro que deseas eliminar la inspección ${inspeccion.codigo}? Esta acción no se puede deshacer.`,
      'Eliminar',
      true,
    );
    if (!confirmado) return;

    try {
      await this.ui.conCarga('Eliminando...', this.inspeccionesService.eliminar(inspeccion.id));
      await this.ui.toast(`Inspección ${inspeccion.codigo} eliminada`);
      await this.nav.navigateBack('/inspecciones');
    } catch (error) {
      await this.ui.toast(this.ui.mensajeError(error, 'No se pudo eliminar la inspección'), 'danger');
    }
  }

  private async volverAlListado(mensaje: string): Promise<void> {
    await this.ui.toast(mensaje, 'warning', 3000);
    await this.nav.navigateBack('/inspecciones');
  }
}
