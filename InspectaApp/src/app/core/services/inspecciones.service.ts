import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { from, switchMap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { EstadoInspeccion, Inspeccion, NuevaInspeccion } from '../models/inspeccion.model';

@Injectable({ providedIn: 'root' })
export class InspeccionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/inspecciones`;

  /** GET /inspecciones?estado=  (sin estado devuelve todas). */
  listar(estado?: EstadoInspeccion): Observable<Inspeccion[]> {
    const params = estado ? new HttpParams().set('estado', estado) : undefined;
    return this.http.get<Inspeccion[]>(this.url, { params });
  }

  obtener(id: number): Observable<Inspeccion> {
    return this.http.get<Inspeccion>(`${this.url}/${id}`);
  }

  /** POST /inspecciones como multipart/form-data: datos + fotografías en el campo "fotos". */
  crear(datos: NuevaInspeccion): Observable<Inspeccion> {
    return from(this.construirFormData(datos)).pipe(
      switchMap((formData) => this.http.post<Inspeccion>(this.url, formData)),
    );
  }

  eliminar(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.url}/${id}`);
  }

  private async construirFormData(datos: NuevaInspeccion): Promise<FormData> {
    const fd = new FormData();
    fd.append('sitio', datos.sitio);
    fd.append('tipoId', String(datos.tipoId));
    fd.append('fecha', datos.fecha);
    fd.append('estado', datos.estado);
    if (datos.severidad) fd.append('severidad', datos.severidad);
    fd.append('observaciones', datos.observaciones);
    fd.append('requiereSeguimiento', String(datos.requiereSeguimiento));
    if (datos.fechaSeguimiento) fd.append('fechaSeguimiento', datos.fechaSeguimiento);

    // La foto capturada vive en una URL local (webPath); se lee como Blob y se adjunta como archivo.
    for (const [i, foto] of datos.fotos.entries()) {
      const blob = await (await fetch(foto.webPath)).blob();
      const extension = foto.formato === 'png' ? 'png' : 'jpg';
      fd.append('fotos', blob, `evidencia-${i + 1}.${extension}`);
    }
    return fd;
  }
}
