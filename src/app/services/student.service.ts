import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { StudentPhotoCache } from './student-photo.cache';

export interface ProgrammeJourDTO {
  localId: string;
  jour: string;
  heureDebut: string;
  heureFin: string;
  matiereName: string;
  profNom: string;
  profPrenom: string;
  salleName: string;
}

export interface StudentDashboardDTO {
  nombreCoursAujourdHui: number;
  moyenneGenerale: number | null;
  coursAujourdHui: ProgrammeJourDTO[];
  alertesNonLues?: number;
}

export interface AlerteEtudiantDTO {
  localId: string;
  title: string;
  description: string;
  typeAlerte: string;
  annonceTitre: string;
  annonceContenu: string;
  annonceType: string;
  createdAt: string;
  read?: boolean;
}

export interface AlertesPage {
  items: AlerteEtudiantDTO[];
  page: number;
  size: number;
  total: number;
  unread: number;
}

export interface NoteEtudiantDTO {
  localId: string;
  matiereName: string;
  type: string;
  note: number;
  date: string;
  valider: boolean;
}

export interface NotesGroupesParMatiereDTO {
  matiereName: string;
  matiereLocalId: string;
  moyenne: number;
  notes: NoteEtudiantDTO[];
}

export interface ReleverEtudiantDTO {
  localId: string;
  matiereName?: string; // Nom de la matière (si relevé de matière) ou null (si relevé d'UE)
  ueName?: string; // Nom de l'UE (si relevé d'UE) ou null (si relevé de matière)
  ueLocalId?: string; // ID de l'UE pour grouper
  devoir: number;
  examen: number;
  moyenne: number;
  valider: boolean;
  ue?: boolean; // true si c'est un relevé d'UE, false si c'est un relevé de matière
  matieresIndividuelles?: ReleverMatiereIndividuelleDTO[]; // Liste des matières individuelles de l'UE (si ue = true)
}

export interface ReleverMatiereIndividuelleDTO {
  matiereName: string;
  devoir: number;
  examen: number;
  moyenne: number;
  valider: boolean;
}

export interface DocumentEtudiantDTO {
  localId: string;
  titre: string;
  url: string;
  createdAt: string;
}

export interface ProgrammeAvecDocumentsDTO {
  programmeLocalId: string;
  matiereName: string;
  profNom: string;
  profPrenom: string;
  jour: string;
  heureDebut: string;
  heureFin: string;
  salleName: string;
  nombreDocuments: number;
  dernierDocumentDate: string;
  documents: DocumentEtudiantDTO[];
}

export interface StudentProfileDTO {
  inscrit: boolean;
  localId: string;
  nom: string;
  prenom: string;
  email: string;
  username: string;
  numero: string;
  sexe: string;
  idNum: string;
  dateOfBirth: string;
  niveau?: string;
  filiere?: string;
  anneeAcademique?: string;
  photo?: string | null;
  photoUrl?: string | null;
  diplomeFin?: boolean;
  diplomeDisponible?: boolean;
  diplomeBlocage?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class StudentService {
  private apiUrl = environment.apiUrl || 'http://localhost:8080/api';

  constructor(private http: HttpClient, private photoCache: StudentPhotoCache) {}

  cachedPhotoUrl(studentId: string): string | null {
    return this.photoCache.cachedUrl(studentId);
  }

  rememberPhoto(studentId: string, photoKey: string | null | undefined, signedUrl: string | null | undefined): string | null {
    return this.photoCache.remember(studentId, photoKey, signedUrl);
  }

  forgetPhoto(studentId?: string): void {
    this.photoCache.clear(studentId);
  }

  getDashboardData(studentLocalId: string): Observable<StudentDashboardDTO> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<StudentDashboardDTO>(
      `${this.apiUrl}/student/${studentLocalId}/dashboard`,
      { headers }
    );
  }

  getRecentAlertes(studentLocalId: string): Observable<AlerteEtudiantDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<AlerteEtudiantDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/alertes`,
      { headers }
    );
  }

  getAlertesHistorique(studentLocalId: string, page = 0, size = 20): Observable<AlertesPage> {
    return this.http.get<AlertesPage>(
      `${this.apiUrl}/student/${studentLocalId}/alertes/historique`,
      { params: { page: String(page), size: String(size) } }
    );
  }

  markAlerteRead(studentLocalId: string, alerteId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/student/${studentLocalId}/alertes/${alerteId}/lu`, {});
  }

  markAllAlertesRead(studentLocalId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/student/${studentLocalId}/alertes/lu-toutes`, {});
  }

  getRecentNotes(studentLocalId: string): Observable<NoteEtudiantDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<NoteEtudiantDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/notes/recent`,
      { headers }
    );
  }

  getProgrammes(studentLocalId: string): Observable<ProgrammeJourDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<ProgrammeJourDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/programmes`,
      { headers }
    );
  }

  getNotesGroupesParMatiere(studentLocalId: string): Observable<NotesGroupesParMatiereDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<NotesGroupesParMatiereDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/notes/groupes`,
      { headers }
    );
  }

  getRelevers(studentLocalId: string): Observable<ReleverEtudiantDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<ReleverEtudiantDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/relevers`,
      { headers }
    );
  }

  getProgrammesAvecDocuments(studentLocalId: string): Observable<ProgrammeAvecDocumentsDTO[]> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<ProgrammeAvecDocumentsDTO[]>(
      `${this.apiUrl}/student/${studentLocalId}/programmes/documents`,
      { headers }
    );
  }

  getDocumentDownloadLink(documentId: string): Observable<{url: string; expiresIn: number}> {
    return this.http.get<{url: string; expiresIn: number}>(`${this.apiUrl}/documents/${encodeURIComponent(documentId)}/download-link`);
  }

  getDocumentContent(documentId: string): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.apiUrl}/documents/${encodeURIComponent(documentId)}/content`, {
      observe: 'response',
      responseType: 'blob',
    });
  }

  getTuitionBalance(studentLocalId: string): Observable<TuitionBalance> {
    return this.http.get<TuitionBalance>(`${this.apiUrl}/student/${encodeURIComponent(studentLocalId)}/solde-scolarite`);
  }

  getStudentProfile(studentLocalId: string): Observable<StudentProfileDTO> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return this.http.get<any>(
      `${this.apiUrl}/student/${studentLocalId}`,
      { headers }
    ).pipe(
      map((student: any) => {
        const profile: StudentProfileDTO = {
          inscrit: student.inscrit === true,
          localId: student.localId || '',
          nom: student.nom || '',
          prenom: student.prenom || '',
          email: student.email || '',
          username: student.username || '',
          numero: student.numero || '',
          sexe: student.sexe || '',
          idNum: student.idNum || '',
          dateOfBirth: student.dateOfBirth || '',
          niveau: student.niveau || '',
          filiere: student.filiere || '',
          anneeAcademique: student.anneeAcademique || '',
          photo: student.photo || null,
          photoUrl: student.photoUrl || null
        };
        return profile;
      })
    );
  }
}

export interface TuitionBalance {
  reduction: number | null; totalNet: number | null;
  configured: boolean; nonClasse: number; autresFrais: number; total: number | null; encaisse: number;
  reliquat: number | null; avance: number | null; retard: number | null; report?: number | null; reportCouvert?: number | null;
  echeances: {libelle: string; dateLimite: string; montant: number; reduction: number; montantNet: number; restant: number; enRetard: boolean}[];
}
