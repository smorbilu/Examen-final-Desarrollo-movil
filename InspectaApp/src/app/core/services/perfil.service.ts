import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { Perfil, PerfilEditable } from '../models/usuario.model';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/perfil`;

  obtener(): Observable<Perfil> {
    return this.http.get<Perfil>(this.url);
  }

  actualizar(datos: PerfilEditable): Observable<Perfil> {
    return this.http.put<Perfil>(this.url, datos);
  }
}
