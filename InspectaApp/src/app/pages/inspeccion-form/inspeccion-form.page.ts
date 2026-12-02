import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import type { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCol,
  IonContent,
  IonDatetime,
  IonDatetimeButton,
  IonGrid,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, cameraReverseOutline, saveOutline, trashOutline } from 'ionicons/icons';

import type { EstadoInspeccion, FotoEvidencia, Severidad, TipoInspeccion } from '../../core/models/inspeccion.model';
import { SEVERIDADES } from '../../core/models/inspeccion.model';
import { CamaraService, PermisoCamaraDenegadoError } from '../../core/services/camara.service';
import { InspeccionesService } from '../../core/services/inspecciones.service';
import { TiposInspeccionService } from '../../core/services/tipos-inspeccion.service';
import { UiService } from '../../core/services/ui.service';
import { hoyISO, soloFecha } from '../../core/utils/fechas';
import {
  fechaNoFuturaValidator,
  rangoFotosValidator,
  seguimientoPosteriorValidator,
} from '../../core/validators/inspeccion.validators';

const MIN_FOTOS = 1;
const MIN_FOTOS_CRITICA = 2;
const MAX_FOTOS = 3;

/** Formulario tipado (Typed Reactive Forms). */
interface InspeccionForm {
  sitio: FormControl<string>;
  tipoId: FormControl<number | null>;
  fecha: FormControl<string>;
  estado: FormControl<EstadoInspeccion | null>;
  severidad: FormControl<Severidad | null>;
  observaciones: FormControl<string>;
  requiereSeguimiento: FormControl<boolean>;
  fechaSeguimiento: FormControl<string | null>;
  fotos: FormControl<FotoEvidencia[]>;
}

@Component({
  selector: 'app-inspeccion-form',
  templateUrl: './inspeccion-form.page.html',
  styleUrls: ['./inspeccion-form.page.scss'],
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonDatetime,
    IonDatetimeButton,
    IonModal,
    IonRadioGroup,
    IonRadio,
    IonTextarea,
    IonToggle,
    IonButton,
    IonIcon,
    IonText,
    IonNote,
    IonGrid,
    IonRow,
    IonCol,
    IonSpinner,
  ],
})
export class InspeccionFormPage implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tiposService = inject(TiposInspeccionService);
  private readonly inspeccionesService = inject(InspeccionesService);
  private readonly camara = inject(CamaraService);
  private readonly ui = inject(UiService);
  private readonly nav = inject(NavController);

  readonly maxFotos = MAX_FOTOS;
  readonly severidades = SEVERIDADES;
  readonly hoy = hoyISO();

  readonly form: FormGroup<InspeccionForm> = this.fb.group(
    {
      sitio: this.fb.control('', [Validators.required, Validators.minLength(5), Validators.maxLength(60)]),
      tipoId: this.fb.control<number | null>(null, Validators.required),
      fecha: this.fb.control(this.hoy, [Validators.required, fechaNoFuturaValidator]),
      estado: this.fb.control<EstadoInspeccion | null>(null, Validators.required),
      severidad: this.fb.control<Severidad | null>(null),
      observaciones: this.fb.control(''),
      requiereSeguimiento: this.fb.control(false),
      fechaSeguimiento: this.fb.control<string | null>({ value: null, disabled: true }),
      fotos: this.fb.control<FotoEvidencia[]>([], rangoFotosValidator(MIN_FOTOS, MAX_FOTOS)),
    },
    { validators: seguimientoPosteriorValidator },
  );

  readonly c = this.form.controls;

  // Señales derivadas del formulario para refrescar la vista
  readonly estado = toSignal(this.c.estado.valueChanges, { initialValue: this.c.estado.value });
  readonly requiereSeguimiento = toSignal(this.c.requiereSeguimiento.valueChanges, {
    initialValue: this.c.requiereSeguimiento.value,
  });
  readonly fotos = toSignal(this.c.fotos.valueChanges, { initialValue: this.c.fotos.value });
  readonly estadoFormulario = toSignal(this.form.statusChanges, { initialValue: this.form.status });

  readonly tipos = signal<TipoInspeccion[]>([]);
  readonly cargandoTipos = signal(true);
  readonly errorTipos = signal<string | null>(null);
  readonly minimoFotos = signal(MIN_FOTOS);
  readonly capturando = signal(false);
  readonly guardando = signal(false);

  constructor() {
    addIcons({ cameraOutline, cameraReverseOutline, saveOutline, trashOutline });

    // Validación condicional dinámica con valueChanges + updateValueAndValidity()
    this.c.estado.valueChanges.pipe(takeUntilDestroyed()).subscribe((estado) => this.aplicarReglasEstado(estado));
    this.c.severidad.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((severidad) => this.aplicarReglasFotos(severidad));
    this.c.requiereSeguimiento.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((requiere) => this.aplicarReglasSeguimiento(requiere));
  }

  ngOnInit(): void {
    this.cargarTipos();
  }

  /** El catálogo de tipos viene del backend (GET /tipos-inspeccion). */
  cargarTipos(): void {
    this.cargandoTipos.set(true);
    this.errorTipos.set(null);
    this.tiposService.listar().subscribe({
      next: (tipos) => {
        this.tipos.set(tipos);
        this.cargandoTipos.set(false);
      },
      error: (error: unknown) => {
        this.errorTipos.set(this.ui.mensajeError(error, 'No se pudieron cargar los tipos de inspección'));
        this.cargandoTipos.set(false);
      },
    });
  }

  /** No conforme: severidad obligatoria y observaciones obligatorias (mín. 20). Conforme: ambas opcionales. */
  private aplicarReglasEstado(estado: EstadoInspeccion | null): void {
    const { severidad, observaciones } = this.c;
    if (estado === 'NO_CONFORME') {
      severidad.setValidators(Validators.required);
      observaciones.setValidators([Validators.required, Validators.minLength(20)]);
    } else {
      severidad.clearValidators();
      severidad.setValue(null);
      severidad.markAsUntouched();
      observaciones.clearValidators();
    }
    severidad.updateValueAndValidity();
    observaciones.updateValueAndValidity();
  }

  /** Severidad Crítica exige al menos 2 fotografías; en otro caso, al menos 1. */
  private aplicarReglasFotos(severidad: Severidad | null): void {
    const minimo = severidad === 'CRITICA' ? MIN_FOTOS_CRITICA : MIN_FOTOS;
    this.minimoFotos.set(minimo);
    this.c.fotos.setValidators(rangoFotosValidator(minimo, MAX_FOTOS));
    this.c.fotos.updateValueAndValidity();
  }

  /** El toggle habilita la fecha de seguimiento (por defecto, una semana después de la inspección). */
  private aplicarReglasSeguimiento(requiere: boolean): void {
    const { fechaSeguimiento } = this.c;
    if (requiere) {
      fechaSeguimiento.setValidators(Validators.required);
      fechaSeguimiento.setValue(sumarDias(soloFecha(this.c.fecha.value) || this.hoy, 7));
      fechaSeguimiento.enable();
    } else {
      fechaSeguimiento.clearValidators();
      fechaSeguimiento.reset(null);
      fechaSeguimiento.disable();
    }
    fechaSeguimiento.updateValueAndValidity();
  }

  /** Errores visibles solo si el control fue tocado (touched) o modificado (dirty). */
  mostrarError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  mostrarErrorSeguimiento(): boolean {
    const control = this.c.fechaSeguimiento;
    return this.form.hasError('seguimientoNoPosterior') && (control.touched || control.dirty);
  }

  /* ---------------- Cámara ---------------- */

  /** Toma una foto nueva, o reemplaza la foto en la posición indicada. */
  async tomarFoto(reemplazar?: number): Promise<void> {
    if (reemplazar === undefined && this.c.fotos.value.length >= MAX_FOTOS) {
      await this.ui.toast(`Solo puedes adjuntar ${MAX_FOTOS} fotografías`, 'warning');
      return;
    }

    this.capturando.set(true);
    try {
      const foto = await this.camara.tomarFoto();
      if (!foto) return; // el usuario canceló

      const fotos = [...this.c.fotos.value];
      if (reemplazar === undefined) fotos.push(foto);
      else fotos[reemplazar] = foto;
      this.actualizarFotos(fotos);
    } catch (error) {
      if (error instanceof PermisoCamaraDenegadoError) {
        await this.ui.alerta(
          'Permiso de cámara denegado',
          'InspectaApp necesita acceso a la cámara para adjuntar evidencia fotográfica. ' +
            'Habilítalo en Ajustes > Aplicaciones > InspectaApp > Permisos > Cámara e inténtalo de nuevo.',
        );
      } else {
        await this.ui.toast('No se pudo tomar la fotografía', 'danger');
      }
    } finally {
      this.capturando.set(false);
    }
  }

  eliminarFoto(indice: number): void {
    this.actualizarFotos(this.c.fotos.value.filter((_, i) => i !== indice));
  }

  private actualizarFotos(fotos: FotoEvidencia[]): void {
    this.c.fotos.setValue(fotos);
    this.c.fotos.markAsDirty();
    this.c.fotos.markAsTouched();
  }

  /* ---------------- Guardar ---------------- */

  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    this.guardando.set(true);
    try {
      const creada = await this.ui.conCarga(
        'Guardando inspección...',
        this.inspeccionesService.crear({
          sitio: v.sitio.trim(),
          tipoId: v.tipoId as number,
          fecha: soloFecha(v.fecha),
          estado: v.estado as EstadoInspeccion,
          severidad: v.estado === 'NO_CONFORME' ? v.severidad : null,
          observaciones: v.observaciones.trim(),
          requiereSeguimiento: v.requiereSeguimiento,
          fechaSeguimiento: v.requiereSeguimiento ? soloFecha(v.fechaSeguimiento) : null,
          fotos: v.fotos,
        }),
      );
      await this.ui.alerta('Inspección registrada', `Se generó el código ${creada.codigo}.`);
      await this.nav.navigateBack('/inspecciones'); // el listado se recarga en ionViewWillEnter
    } catch (error) {
      await this.ui.toast(this.ui.mensajeError(error, 'No se pudo guardar la inspección'), 'danger', 3500);
    } finally {
      this.guardando.set(false);
    }
  }
}

function sumarDias(fechaISO: string, dias: number): string {
  const [a, m, d] = fechaISO.split('-').map(Number);
  const fecha = new Date(a, m - 1, d + dias);
  const mm = String(fecha.getMonth() + 1).padStart(2, '0');
  const dd = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mm}-${dd}`;
}
