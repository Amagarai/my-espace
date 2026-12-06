import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { FCM } from '@capacitor-community/fcm';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

export interface FcmTokenRequest {
  token: string;
  studentLocalId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class FcmService {
  private apiUrl = environment.apiUrl || 'http://localhost:8080/api';
  private currentToken: string | null = null;
  private registered = false;
  private listening = false;

  constructor(private http: HttpClient) {}

  /**
   * Demande la permission puis écoute la rotation du jeton et le retour au premier plan.
   */
  async watchLifecycle(): Promise<void> {
    if (!Capacitor.isNativePlatform() || this.listening) return;
    this.listening = true;
    await PushNotifications.addListener('registration', () => {
      void this.publishCurrentToken(false);
    });
    await App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void this.initializeAndRegister();
    });
  }

  async requestPermissions(): Promise<boolean> {
    try {
      if (!Capacitor.isNativePlatform()) return false;
      const current = await PushNotifications.checkPermissions();
      if (current.receive === 'granted') return true;
      const asked = await PushNotifications.requestPermissions();
      return asked.receive === 'granted';
    } catch (error) {
      console.error('Erreur lors de la demande de permissions:', error);
      return false;
    }
  }

  async initializeAndRegister(): Promise<void> {
    try {
      if (!Capacitor.isNativePlatform() || !this.studentLocalId()) return;
      if (!await this.ensureReady()) return;
      await this.publishCurrentToken(true);
    } catch (error) {
      console.error('Erreur lors de l\'initialisation de FCM:', error);
    }
  }

  /**
   * Désactive le jeton de cet appareil avant la fin de session.
   * L'appel est ignoré hors téléphone ; un échec ne bloque pas la déconnexion.
   */
  async unregister(): Promise<void> {
    const token = this.currentToken;
    this.currentToken = null;
    if (!token || !this.studentLocalId()) return;
    try {
      await firstValueFrom(this.http.post(`${this.apiUrl}/fcm-token/unregister`, { token }, { headers: this.jsonHeaders() }));
    } catch (error) {
      console.error('Erreur lors de la désinscription FCM:', error);
    }
  }

  private async ensureReady(): Promise<boolean> {
    if (!await this.requestPermissions()) return false;
    if (this.registered) return true;
    await PushNotifications.register();
    if (Capacitor.getPlatform() === 'ios') await this.waitForAPNSToken(15000);
    this.registered = true;
    return true;
  }

  private async publishCurrentToken(force: boolean): Promise<void> {
    const studentLocalId = this.studentLocalId();
    if (!studentLocalId) return;
    let token: string | null = null;
    try {
      token = (await FCM.getToken())?.token ?? null;
    } catch (error) {
      console.error('Erreur lors de la récupération du token FCM:', error);
      return;
    }
    if (!token || (!force && token === this.currentToken)) return;
    this.currentToken = token;
    try {
      await firstValueFrom(this.http.post(`${this.apiUrl}/fcm-token/register`, { token, studentLocalId }, { headers: this.jsonHeaders() }));
    } catch (error) {
      this.currentToken = null;
      console.error('Erreur lors de l\'enregistrement du token FCM:', error);
    }
  }

  private studentLocalId(): string | null {
    const raw = localStorage.getItem('studentDetail');
    if (!raw) return null;
    try {
      const id = JSON.parse(raw).localId;
      return typeof id === 'string' && id ? id : null;
    } catch {
      return null;
    }
  }

  private jsonHeaders(): HttpHeaders {
    return new HttpHeaders({ 'Content-Type': 'application/json' });
  }

  private async waitForAPNSToken(timeoutMs: number = 10000): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      let registration: { remove: () => Promise<void> } | undefined;
      let error: { remove: () => Promise<void> } | undefined;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        void registration?.remove();
        void error?.remove();
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      void PushNotifications.addListener('registration', () => finish(true)).then(handle => {
        registration = handle;
        if (settled) void handle.remove();
      });
      void PushNotifications.addListener('registrationError', () => finish(false)).then(handle => {
        error = handle;
        if (settled) void handle.remove();
      });
    });
  }
}
