import type { HttpInterceptorFn } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { UiService } from '../services/ui.service';

/**
 * Agrega "Authorization: Bearer <token>" a cada petición dirigida al backend.
 * Si el backend responde 401 (token vencido o inválido) cierra la sesión y regresa al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const ui = inject(UiService);

  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const esLogin = req.url.endsWith('/auth/login');

  return from(auth.obtenerToken()).pipe(
    switchMap((token) =>
      next(token && !esLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req),
    ),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !esLogin) {
        void auth.cerrarSesion().then(() => ui.toast('Tu sesión expiró. Inicia sesión de nuevo.', 'warning'));
      }
      return throwError(() => error);
    }),
  );
};
