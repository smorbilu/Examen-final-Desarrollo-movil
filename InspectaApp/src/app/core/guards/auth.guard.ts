import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

/** Protege las rutas internas: sin sesión válida redirige al login. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.sesionValida()) ? true : router.createUrlTree(['/login']);
};

/** Evita volver a ver el login si ya hay una sesión activa. */
export const invitadoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.sesionValida()) ? router.createUrlTree(['/inspecciones']) : true;
};
