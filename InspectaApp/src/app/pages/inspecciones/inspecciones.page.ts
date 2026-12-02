import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RefresherCustomEvent } from '@ionic/angular';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  calendarOutline,
  documentTextOutline,
  imageOutline,
  logOutOutline,
  personCircleOutline,
  refreshOutline,
  searchOutline,
} from 'ionicons/icons';

import type { EstadoInspeccion, Inspeccion } from '../../core/models/inspeccion.model';
import { colorEstado, colorSeveridad, etiquetaEstado, etiquetaSeveridad } from '../../core/models/inspeccion.model';
import { AuthService } from '../../core/services/auth.service';
import { InspeccionesService } from '../../core/services/inspecciones.service';
import { UiService } from '../../core/services/ui.service';

type FiltroEstado = 'TODAS' | EstadoInspeccion;

@Component({
  selector: 'app-inspecciones',
  templateUrl: './inspecciones.page.html',
  styleUrls: ['./inspecciones.page.scss'],
  imports: [
    DatePipe,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSearchbar,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonChip,
    IonSpinner,
    IonFab,
    IonFabButton,
  ],
})
export class InspeccionesPage {
  private readonly auth = inject(AuthService);
  private readonly inspeccionesService = inject(InspeccionesService);
  private readonly ui = inject(UiService);

  readonly usuario = this.auth.usuario;
  readonly carne = this.auth.carne;

  readonly inspecciones = signal<Inspeccion[]>([]);
  readonly filtroEstado = signal<FiltroEstado>('TODAS');
  readonly busqueda = signal('');
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  /** Filtro local por nombre del sitio o código de inspección (ion-searchbar). */
  readonly inspeccionesFiltradas = computed(() => {
    const texto = normalizar(this.busqueda());
    if (!texto) return this.inspecciones();
    return this.inspecciones().filter(
      (i) => normalizar(i.sitio).includes(texto) || normalizar(i.codigo).includes(texto),
    );
  });

  readonly colorEstado = colorEstado;
  readonly colorSeveridad = colorSeveridad;
  readonly etiquetaEstado = etiquetaEstado;
  readonly etiquetaSeveridad = etiquetaSeveridad;

  constructor() {
    addIcons({
      add,
      calendarOutline,
      documentTextOutline,
      imageOutline,
      logOutOutline,
      personCircleOutline,
      refreshOutline,
      searchOutline,
    });
  }

  /** Se ejecuta cada vez que se entra a la pantalla (también al volver del formulario o del detalle). */
  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(refresher?: RefresherCustomEvent): void {
    if (!refresher) this.cargando.set(true);
    this.error.set(null);
    const filtro = this.filtroEstado();
    this.inspeccionesService.listar(filtro === 'TODAS' ? undefined : filtro).subscribe({
      next: (lista) => this.inspecciones.set(lista),
      error: (error: unknown) => {
        this.error.set(this.ui.mensajeError(error, 'No se pudieron cargar las inspecciones'));
        this.cargando.set(false);
        void refresher?.target.complete();
      },
      complete: () => {
        this.cargando.set(false);
        void refresher?.target.complete();
      },
    });
  }

  cambiarFiltro(valor: unknown): void {
    this.filtroEstado.set((valor as FiltroEstado) ?? 'TODAS');
    this.cargar();
  }

  buscar(valor: string | null | undefined): void {
    this.busqueda.set(valor ?? '');
  }

  async cerrarSesion(): Promise<void> {
    if (await this.ui.confirmar('Cerrar sesión', '¿Deseas cerrar tu sesión?', 'Cerrar sesión')) {
      await this.auth.cerrarSesion();
    }
  }
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
