import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular/standalone';

export const AUTH_REFRESH_RETRY = new HttpContextToken(() => false);

const AUTH_PUBLIC = [
  '/auth/login',
  '/auth/refresh',
  '/auth/register',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/parent/login',
  '/auth/test',
  '/api/parents/save'
];

function isAuthPublic(url: string): boolean {
  return AUTH_PUBLIC.some(path => url.includes(path));
}

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const toastController = inject(ToastController);

  if (isAuthPublic(req.url)) {
    return next(req);
  }

  const token = authService.getToken();
  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401 || req.context.get(AUTH_REFRESH_RETRY)) {
        if (error.status === 401) {
          authService.clearAuthData();
          router.navigate(['/login']);
        } else if (error.status === 403) {
          if (error.error?.code === 'ABONNEMENT_BLOQUE') {
            void toastController.create({
              message: error.error.message || 'Votre abonnement est terminé. Consultation seule.',
              duration: 4000,
              color: 'warning',
              position: 'top'
            }).then(toast => toast.present());
          } else {
            console.error('Accès refusé - Droits insuffisants');
          }
        }
        return throwError(() => error);
      }

      return authService.refreshSession().pipe(
        switchMap(freshToken => next(req.clone({
          setHeaders: { Authorization: `Bearer ${freshToken}` },
          context: req.context.set(AUTH_REFRESH_RETRY, true)
        }))),
        catchError(refreshError => {
          authService.clearAuthData();
          router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    })
  );
};
