import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap, catchError, throwError, map, finalize, shareReplay } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { StudentPhotoCache } from './student-photo.cache';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  localId: string;
  nom: string;
  prenom: string;
  email: string;
  username: string;
  type: string;
  roles: string[];
  token: string;
  refreshToken?: string;
  univId?: string;
  abonnementStatut?: string;
  abonnementFin?: string | null;
  abonnementMessage?: string | null;
  mustChangePassword?: boolean;
}

export interface SubscriptionStatus {
  abonnementStatut?: string;
  abonnementFin?: string | null;
  abonnementMessage?: string | null;
}

export function resolveAbonnementStatut(
  statut?: string | null,
  fin?: string | null
): 'ACTIF' | 'SUSPENDU' | 'EXPIRE' | null {
  const raw = String(statut || '').toUpperCase();
  if (raw === 'ACTIF' || raw === 'SUSPENDU' || raw === 'EXPIRE') {
    return raw;
  }
  if (!fin) {
    return null;
  }
  const end = new Date(fin);
  if (Number.isNaN(end.getTime())) {
    return null;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return end >= today ? 'ACTIF' : 'EXPIRE';
}

export function subscriptionBanner(
  statut?: string | null,
  fin?: string | null,
  message?: string | null
) {
  const resolved = resolveAbonnementStatut(statut, fin);
  return {
    statut: resolved,
    lectureSeule: resolved === 'SUSPENDU' || resolved === 'EXPIRE',
    titre: resolved === 'SUSPENDU' ? 'Université suspendue'
      : resolved === 'EXPIRE' ? 'Abonnement terminé' : '',
    message: (message && message.trim()) || (
      resolved === 'SUSPENDU'
        ? 'Cette université est suspendue. Vous pouvez consulter vos données mais plus en ajouter.'
        : resolved === 'EXPIRE'
          ? 'Votre abonnement est terminé. Vous pouvez consulter vos données mais plus en ajouter.'
          : ''
    )
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl || 'http://localhost:8080/api';
  private readonly TOKEN_KEY = 'jwt_token';
  private readonly REFRESH_KEY = 'refresh_token';
  private readonly USER_KEY = 'studentDetail';
  private refreshInFlight: Observable<string> | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private photoCache: StudentPhotoCache
  ) {}

  login(credentials: LoginRequest): Observable<LoginResponse> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    console.log('🔐 Tentative de connexion:', {
      url: `${this.apiUrl}/auth/login`,
      email: credentials.email,
      passwordLength: credentials.password?.length || 0
    });

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/auth/login`,
      credentials,
      { headers }
    ).pipe(
      tap(response => {
        console.log('✅ Connexion réussie:', { ...response, token: response.token ? '[présent]' : null, refreshToken: response.refreshToken ? '[présent]' : null });
        this.persistTokens(response);
      }),
      catchError(error => {
        console.error('❌ Erreur de connexion:', {
          status: error.status,
          statusText: error.statusText,
          error: error.error,
          message: error.error?.message || error.message
        });
        return throwError(() => error);
      })
    );
  }

  getSubscriptionStatus(): Observable<SubscriptionStatus> {
    return this.http.get<SubscriptionStatus>(`${this.apiUrl}/auth/subscription`).pipe(
      tap(status => this.patchStoredUser({
        abonnementStatut: status.abonnementStatut,
        abonnementFin: status.abonnementFin || null,
        abonnementMessage: status.abonnementMessage || null
      } as LoginResponse))
    );
  }

  refreshSession(): Observable<string> {
    if (!this.refreshInFlight) {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) {
        return throwError(() => new Error('no_refresh_token'));
      }
      this.refreshInFlight = this.http.post<LoginResponse>(
        `${this.apiUrl}/auth/refresh`,
        { refreshToken }
      ).pipe(
        tap(response => this.persistTokens(response)),
        map(response => response.token),
        finalize(() => { this.refreshInFlight = null; }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.refreshInFlight;
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/auth/forgot-password`, { email });
  }

  resetPassword(request: { email: string; code: string; newPassword: string }): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/reset-password`, request);
  }

  changePassword(request: { currentPassword: string; newPassword: string }): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/change-password`, request).pipe(
      tap(() => {
        this.clearAuthData();
        this.router.navigate(['/login']);
      })
    );
  }

  logout(): Observable<any> {
    const token = this.getToken();
    const refreshToken = this.getRefreshToken();
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    });

    return this.http.post(
      `${this.apiUrl}/auth/logout`,
      refreshToken ? { refreshToken } : {},
      { headers }
    ).pipe(
      tap(() => {
        this.clearAuthData();
        this.router.navigate(['/login']);
      })
    );
  }

  getToken(): string | null {
    const token = localStorage.getItem(this.TOKEN_KEY);
    if (token) {
      return token;
    }

    const userDetailStr = localStorage.getItem(this.USER_KEY);
    if (userDetailStr) {
      try {
        const userDetail = JSON.parse(userDetailStr);
        return userDetail.token || null;
      } catch (error) {
        console.error('Erreur lors de la lecture du token:', error);
        return null;
      }
    }

    return null;
  }

  getRefreshToken(): string | null {
    const stored = localStorage.getItem(this.REFRESH_KEY);
    if (stored) {
      return stored;
    }
    const userDetailStr = localStorage.getItem(this.USER_KEY);
    if (!userDetailStr) {
      return null;
    }
    try {
      const userDetail = JSON.parse(userDetailStr);
      return userDetail.refreshToken || null;
    } catch {
      return null;
    }
  }

  isAuthenticated(): boolean {
    return this.getToken() !== null || this.getRefreshToken() !== null;
  }

  clearAuthData(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.photoCache.clear();
  }

  private persistTokens(response: LoginResponse): void {
    if (response.token) {
      localStorage.setItem(this.TOKEN_KEY, response.token);
    }
    if (response.refreshToken) {
      localStorage.setItem(this.REFRESH_KEY, response.refreshToken);
    }
    this.patchStoredUser(response);
  }

  private patchStoredUser(response: LoginResponse): void {
    const raw = localStorage.getItem(this.USER_KEY);
    if (!raw) {
      return;
    }
    try {
      const detail = JSON.parse(raw);
      detail.token = response.token ?? detail.token;
      if (response.refreshToken) {
        detail.refreshToken = response.refreshToken;
      }
      if (response.abonnementStatut) {
        detail.abonnementStatut = response.abonnementStatut;
      }
      if (response.abonnementFin !== undefined) {
        detail.abonnementFin = response.abonnementFin;
      }
      if (response.abonnementMessage !== undefined) {
        detail.abonnementMessage = response.abonnementMessage;
      }
      localStorage.setItem(this.USER_KEY, JSON.stringify(detail));
    } catch {
      // ignore malformed cache
    }
  }
}
