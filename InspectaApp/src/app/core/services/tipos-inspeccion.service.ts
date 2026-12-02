import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { TipoInspeccion } from '../models/inspeccion.model';

/** Catálogo de tipos de inspección: viene del backend, no está escrito en la app. */
@Injectable({ providedIn: 'root' })
export class TiposInspeccionService {
  private readonly http = inject(HttpClient);

  listar(): Observable<TipoInspeccion[]> {
    return this.http.get<TipoInspeccion[]>(`${environment.apiUrl}/tipos-inspeccion`);
  }
}
