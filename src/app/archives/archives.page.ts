import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
} from '@ionic/angular';
import { Subscription } from 'rxjs';
import { environment } from '../../environments/environment';
import { TuitionBalance } from '../services/student.service';

interface Inscription {
  enrollmentId: string;
  annee: string;
  classe: string;
  universite: string;
}
interface Archive {
  inscription: Inscription;
  solde: TuitionBalance;
  notes: {
    id: string;
    matiere: string;
    type: string;
    note: number | null;
    date: string;
  }[];
  releves: {
    id: string;
    libelle: string;
    type: string;
    devoir: number | null;
    examen: number | null;
    moyenne: number | null;
    valide: boolean;
  }[];
  paiements: {
    id: string;
    libelle: string;
    categorie: string;
    montant: number;
    rembourse: number;
    net: number;
    statut: string;
    date: string;
    reference: string;
    restitutions?: {
      id: string;
      montant: number;
      actif: number;
      contrepass: number;
      motif: string;
      mode: string;
      effectueLe: string | null;
      saisiLe: string;
      contrepasse: boolean;
    }[];
  }[];
}
@Component({
  selector: 'app-archives',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
  ],
  templateUrl: './archives.page.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./archives.page.scss'],
})
export class ArchivesPage implements OnDestroy {
  inscriptions: Inscription[] = [];
  selected = '';
  detail: Archive | null = null;
  loading = false;
  detailLoading = false;
  error = '';
  detailError = '';
  private listRequest?: Subscription;
  private detailRequest?: Subscription;
  constructor(private http: HttpClient) {}
  ionViewWillEnter() {
    this.load();
  }
  ionViewWillLeave() {
    this.clear();
  }
  ngOnDestroy() {
    this.clear();
  }
  private clear() {
    this.listRequest?.unsubscribe();
    this.detailRequest?.unsubscribe();
    this.inscriptions = [];
    this.selected = '';
    this.detail = null;
    this.loading = false;
    this.detailLoading = false;
  }
  load() {
    this.clear();
    this.error = '';
    this.detailError = '';
    this.loading = true;
    this.listRequest = this.http
      .get<Inscription[]>(`${environment.apiUrl}/student/me/archives`)
      .subscribe({
        next: (rows) => {
          this.inscriptions = rows;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.error = 'Impossible de charger vos anciennes inscriptions.';
        },
      });
  }
  choose() {
    this.detailRequest?.unsubscribe();
    this.detail = null;
    this.detailError = '';
    this.detailLoading = false;
    if (!this.selected) return;
    this.detailLoading = true;
    this.detailRequest = this.http
      .get<Archive>(
        `${environment.apiUrl}/student/me/archives/${this.selected}`
      )
      .subscribe({
        next: (data) => {
          this.detail = data;
          this.detailLoading = false;
        },
        error: () => {
          this.detailLoading = false;
          this.detailError = 'Cette archive est indisponible. Réessayez.';
        },
      });
  }
  category(value: string) {
    return value === 'SCOLARITE'
      ? 'Scolarité'
      : value === 'AUTRE'
      ? 'Autres frais'
      : 'À classer';
  }
}
