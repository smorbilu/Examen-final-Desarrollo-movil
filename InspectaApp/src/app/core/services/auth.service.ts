import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Preferences } from '@capacitor/preferences';
import type { Observable } from 'rxjs';
import { switchMap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { Credenciales, Perfil, RespuestaLogin } from '../models/usuario.model';

const CLAVE_TOKEN = 'inspecta_token';
const CLAVE_USUARIO = 'inspecta_usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = environment.apiUrl;

  private readonly token = signal<string | null>(null);
  private readonly _usuario = signal<Perfil | null>(null);
  private cargaInicial?: Promise<void>;

  /** Inspector autenticado (se usa en la barra superior). */
  readonly usuario = this._usuario.asReadonly();
  readonly carne = computed(() => this._usuario()?.carne ?? '');

  /** Lee el token y el usuario guardados en Capacitor Preferences (solo la primera vez). */
  cargarSesion(): Promise<void> {
    this.cargaInicial ??= (async () => {
      const [{ value: token }, { value: usuario }] = await Promise.all([
        Preferences.get({ key: CLAVE_TOKEN }),
        Preferences.get({ key: CLAVE_USUARIO }),
      ]);
      this.token.set(token);
      this._usuario.set(usuario ? (JSON.parse(usuario) as Perfil) : null);
    })();
    return this.cargaInicial;
  }

  async obtenerToken(): Promise<string | null> {
    await this.cargarSesion();
    return this.token();
  }

  /** Hay sesión válida si existe un token y no ha expirado. */
  async sesionValida(): Promise<boolean> {
    const token = await this.obtenerToken();
    if (!token) return false;
    if (tokenExpirado(token)) {
      await this.limpiarSesion();
      return false;
    }
    return true;
  }

  login(credenciales: Credenciales): Observable<RespuestaLogin> {
    return this.http.post<RespuestaLogin>(`${this.api}/auth/login`, credenciales).pipe(
      switchMap(async (respuesta) => {
        await this.guardarSesion(respuesta.token, { ...respuesta.usuario, carne: respuesta.carne });
        return respuesta;
      }),
    );
  }

  /** Actualiza los datos del inspector guardados (por ejemplo, después de editar el perfil). */
  async actualizarUsuario(perfil: Perfil): Promise<void> {
    this._usuario.set(perfil);
    await Preferences.set({ key: CLAVE_USUARIO, value: JSON.stringify(perfil) });
  }

  /** Elimina el token almacenado y regresa al login. */
  async cerrarSesion(): Promise<void> {
    await this.limpiarSesion();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private async guardarSesion(token: string, usuario: Perfil): Promise<void> {
    await Promise.all([
      Preferences.set({ key: CLAVE_TOKEN, value: token }),
      Preferences.set({ key: CLAVE_USUARIO, value: JSON.stringify(usuario) }),
    ]);
    this.token.set(token);
    this._usuario.set(usuario);
  }

  private async limpiarSesion(): Promise<void> {
    await Promise.all([Preferences.remove({ key: CLAVE_TOKEN }), Preferences.remove({ key: CLAVE_USUARIO })]);
    this.token.set(null);
    this._usuario.set(null);
  }
}

/** Lee el campo "exp" del JWT (sin verificar la firma: eso lo hace el backend). */
function tokenExpirado(token: string): boolean {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
