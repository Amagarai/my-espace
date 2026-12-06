import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  document,
  calendarOutline,
  documentTextOutline,
  folderOpenOutline,
  downloadOutline,
  star,
  starOutline,
  documentOutline,
  flask,
  calculator,
  globe,
  book,
  close,
  documentText,
  school,
} from 'ionicons/icons';
import { HttpResponse } from '@angular/common/http';
import {
  StudentService,
  ProgrammeAvecDocumentsDTO,
} from '../services/student.service';
import { FileViewer } from '@capacitor/file-viewer';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { ToastController } from '@ionic/angular';

interface Document {
  id: string;
  localId: string;
  name: string;
  addedDate: string;
  addedDateObj: Date;
  courseId: string;
  url?: string;
}

interface Course {
  id: string;
  localId: string;
  name: string;
  professor: string;
  icon: string;
  color: string;
  lastUpdate: string;
  lastUpdateDate: Date;
  documentsCount: number;
  progress: number;
  isFavorite: boolean;
  documents?: Document[];
}

@Component({
  selector: 'app-document',
  templateUrl: './document.page.html',
  styleUrls: ['./document.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ToastController],
})
export class DocumentPage implements OnInit {
  selectedFilter: string = 'all';
  selectedCourseId: string | null = null;
  courses: Course[] = [];
  isLoadingDocuments: boolean = false;
  downloading = false;
  studentLocalId: string = '';

  constructor(
    private studentService: StudentService,
    private toastController: ToastController
  ) {
    addIcons({
      document: document,
      'calendar-outline': calendarOutline,
      'document-text-outline': documentTextOutline,
      'folder-open-outline': folderOpenOutline,
      'download-outline': downloadOutline,
      star: star,
      'star-outline': starOutline,
      'document-outline': documentOutline,
      flask: flask,
      calculator: calculator,
      globe: globe,
      book: book,
      close: close,
      'document-text': documentText,
      school: school,
    });
  }

  ngOnInit() {
    // Récupérer l'ID de l'étudiant depuis localStorage
    const studentDetailStr = localStorage.getItem('studentDetail');
    if (studentDetailStr) {
      try {
        const studentDetail = JSON.parse(studentDetailStr);
        if (studentDetail.isLoggedIn && studentDetail.localId) {
          this.studentLocalId = studentDetail.localId;
          this.loadProgrammesAvecDocuments();
        }
      } catch (error) {
        console.error(
          'Erreur lors de la lecture des données de session:',
          error
        );
      }
    }
  }

  loadProgrammesAvecDocuments() {
    if (!this.studentLocalId) return;

    this.isLoadingDocuments = true;
    this.studentService
      .getProgrammesAvecDocuments(this.studentLocalId)
      .subscribe({
        next: (data) => {
          this.courses = this.convertToCourses(data);
          console.log('🔍 Programmes avec documents:', this.courses);
          this.isLoadingDocuments = false;
        },
        error: (error) => {
          console.error(
            'Erreur lors du chargement des programmes avec documents:',
            error
          );
          this.isLoadingDocuments = false;
        },
      });
  }

  convertToCourses(data: ProgrammeAvecDocumentsDTO[]): Course[] {
    return data.map((programme) => {
      // Trier les documents par date (plus récent en premier)
      const documents: Document[] = (programme.documents || [])
        .map((doc) => ({
          id: doc.localId,
          localId: doc.localId,
          name: doc.titre,
          addedDate: this.formatDate(doc.createdAt),
          addedDateObj: doc.createdAt ? new Date(doc.createdAt) : new Date(),
          courseId: programme.programmeLocalId,
          url: doc.url,
        }))
        .sort((a, b) => b.addedDateObj.getTime() - a.addedDateObj.getTime());

      // Récupérer la date de mise à jour (date du document le plus récent)
      const lastUpdateDate =
        documents.length > 0 ? documents[0].addedDateObj : new Date();
      const lastUpdate = this.formatRelativeDate(lastUpdateDate);

      return {
        id: programme.programmeLocalId,
        localId: programme.programmeLocalId,
        name: programme.matiereName,
        professor: this.getProfName(programme.profPrenom, programme.profNom),
        icon: this.getSubjectIcon(programme.matiereName),
        color: this.getSubjectColor(programme.matiereName),
        lastUpdate: lastUpdate,
        lastUpdateDate: lastUpdateDate,
        documentsCount: programme.nombreDocuments,
        progress: this.calculateProgress(programme.nombreDocuments), // Placeholder
        isFavorite: false,
        documents: documents,
      };
    });
  }

  getProfName(prenom: string, nom: string): string {
    if (prenom && nom) {
      return `Prof. ${prenom} ${nom}`;
    }
    if (nom) {
      return `Prof. ${nom}`;
    }
    return 'Professeur';
  }

  getSubjectIcon(matiereName: string): string {
    const name = matiereName.toLowerCase();
    if (name.includes('math')) return 'calculator';
    if (name.includes('chimie') || name.includes('bio')) return 'flask';
    if (name.includes('geo')) return 'globe';
    if (
      name.includes('français') ||
      name.includes('francais') ||
      name.includes('littérature')
    )
      return 'book';
    return 'school';
  }

  getSubjectColor(matiereName: string): string {
    const name = matiereName.toLowerCase();
    if (name.includes('math')) return '#d4a574';
    if (name.includes('chimie') || name.includes('bio')) return '#96a896';
    if (name.includes('geo')) return '#d4a574';
    return '#96a896';
  }

  formatDate(dateString: string | null | undefined): string {
    if (!dateString) return 'Date inconnue';
    const date = new Date(dateString);
    const day = date.getDate();
    const months = [
      'Janvier',
      'Février',
      'Mars',
      'Avril',
      'Mai',
      'Juin',
      'Juillet',
      'Août',
      'Septembre',
      'Octobre',
      'Novembre',
      'Décembre',
    ];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  }

  formatRelativeDate(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) {
      return "Il y a moins d'une heure";
    } else if (diffHours < 24) {
      return `Il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
    } else if (diffDays === 1) {
      return 'Hier';
    } else if (diffDays < 7) {
      return `Il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
    } else {
      return this.formatDate(date.toISOString());
    }
  }

  calculateProgress(documentsCount: number): number {
    // Placeholder : progress basé sur le nombre de documents
    // Vous pouvez ajuster cette logique selon vos besoins
    return Math.min(100, documentsCount * 10);
  }

  get filteredCourses(): Course[] {
    let filtered = [...this.courses];

    if (this.selectedFilter === 'recent') {
      // Garder seulement les cours mis à jour dans les 7 derniers jours
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(
        (course) => course.lastUpdateDate >= sevenDaysAgo
      );
    } else if (this.selectedFilter === 'favorites') {
      filtered = filtered.filter((course) => course.isFavorite);
    }

    // Trier par date (plus récent en premier)
    return filtered.sort(
      (a, b) => b.lastUpdateDate.getTime() - a.lastUpdateDate.getTime()
    );
  }

  toggleFavorite(courseId: string) {
    const course = this.courses.find((c) => c.id === courseId);
    if (course) {
      course.isFavorite = !course.isFavorite;
    }
  }

  openCourseDocuments(courseId: string) {
    this.selectedCourseId = courseId;
  }

  closeDocumentsModal() {
    this.selectedCourseId = null;
  }

  getSelectedCourse(): Course | undefined {
    return this.courses.find((c) => c.id === this.selectedCourseId);
  }

  getCourseDocuments(): Document[] {
    if (!this.selectedCourseId) return [];
    const course = this.courses.find((c) => c.id === this.selectedCourseId);
    return course?.documents || [];
  }

  async downloadCourse(course: Course) {
    const docs = course.documents || [];
    if (!docs.length) {
      await this.showToast('Aucun document pour ce cours.', 'danger');
      return;
    }
    await this.saveDocuments(docs);
  }

  async downloadDocument(documentId: string) {
    const doc = this.findDocument(documentId);
    if (!doc) {
      await this.showToast('Document non trouvé', 'danger');
      return;
    }
    await this.saveDocuments([doc]);
  }

  private findDocument(documentId: string): Document | undefined {
    for (const course of this.courses) {
      const found = (course.documents || []).find(
        (item) => item.localId === documentId || item.id === documentId
      );
      if (found) return found;
    }
    return undefined;
  }

  private async saveDocuments(docs: Document[]) {
    if (this.downloading) return;
    this.downloading = true;
    const popup = this.reservePhoneWindow();
    try {
      const files = [];
      for (let index = 0; index < docs.length; index++) {
        files.push(await this.fetchFile(docs[index], index));
      }
      await this.deliver(files, popup);
      if (files.length > 1 && !this.phoneShare(files)) {
        await this.showToast(
          `${files.length} documents téléchargés.`,
          'success'
        );
      }
    } catch (error: any) {
      popup?.close();
      if (error?.name === 'AbortError') return;
      await this.showToast(await this.errorMessage(error), 'danger');
    } finally {
      this.downloading = false;
    }
  }

  private reservePhoneWindow(): Window | null {
    if (
      Capacitor.isNativePlatform() ||
      !this.isPhone() ||
      typeof navigator.share === 'function'
    )
      return null;
    const popup = window.open('', '_blank');
    if (popup) popup.opener = null;
    return popup;
  }

  private isPhone() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  private async fetchFile(doc: Document, index: number): Promise<File> {
    const response = await firstValueFrom(
      this.studentService.getDocumentContent(doc.localId)
    );
    const blob = response.body;
    if (!blob || blob.size === 0) throw new Error('Document indisponible.');
    const type =
      blob.type || this.mimeFromHeader(response) || 'application/octet-stream';
    return new File([blob], this.fileName(doc, response, type, index), {
      type,
    });
  }

  private async deliver(files: File[], popup: Window | null) {
    if (Capacitor.isNativePlatform()) {
      popup?.close();
      await this.openOnDevice(files);
      return;
    }
    if (this.phoneShare(files)) {
      popup?.close();
      try {
        await navigator.share({
          files,
          title: files.length === 1 ? files[0].name : 'Documents du cours',
        });
        return;
      } catch (error: any) {
        if (error?.name === 'AbortError') throw error;
      }
    }
    if (popup && files.length === 1) {
      popup.location.replace(URL.createObjectURL(files[0]));
      return;
    }
    popup?.close();
    files.forEach((file, index) =>
      setTimeout(() => this.saveInBrowser(file), index * 400)
    );
  }

  private phoneShare(files: File[]) {
    return this.isPhone() && !!navigator.canShare?.({ files });
  }

  private saveInBrowser(file: File) {
    const url = URL.createObjectURL(file);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = file.name;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  private async openOnDevice(files: File[]) {
    for (const file of files) {
      const path = `${Date.now()}-${file.name}`;
      const written = await Filesystem.writeFile({
        path,
        data: await this.base64(file),
        directory: Directory.Cache,
      });
      await FileViewer.openDocumentFromLocalPath({ path: written.uri });
    }
  }

  private base64(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const value = String(reader.result || '');
        resolve(
          value.includes(',') ? value.slice(value.indexOf(',') + 1) : value
        );
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  private fileName(
    doc: Document,
    response: HttpResponse<Blob>,
    type: string,
    index: number
  ) {
    const header = response.headers.get('content-disposition') || '';
    const encoded = header.match(/filename\*=UTF-8''([^;]+)/i);
    const plain = header.match(/filename="?([^";]+)"?/i);
    let name = doc.name || 'document';
    if (encoded) {
      try {
        name = decodeURIComponent(encoded[1]);
      } catch {
        /* le titre du cours reste le nom */
      }
    } else if (plain) {
      name = plain[1];
    }
    name =
      name
        .replace(/[\\/:*?"<>|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || 'document';
    if (!/\.[a-z0-9]{2,8}$/i.test(name)) {
      const extension = this.extensionFor(type);
      if (extension) name += extension;
    }
    if (index === 0) return name;
    const dotted = name.match(/^(.*)(\.[^.]+)$/);
    return dotted
      ? `${dotted[1]}-${index + 1}${dotted[2]}`
      : `${name}-${index + 1}`;
  }

  private mimeFromHeader(response: HttpResponse<Blob>) {
    return response.headers.get('content-type')?.split(';')[0]?.trim() || '';
  }

  private extensionFor(type: string) {
    const extensions: Record<string, string> = {
      'application/pdf': '.pdf',
      'application/msword': '.doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        '.docx',
      'application/vnd.ms-excel': '.xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
        '.xlsx',
      'application/vnd.ms-powerpoint': '.ppt',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation':
        '.pptx',
      'text/plain': '.txt',
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'application/zip': '.zip',
    };
    return extensions[type] || '';
  }

  private async errorMessage(error: any) {
    const body = error?.error;
    if (body instanceof Blob) {
      try {
        const parsed = JSON.parse(await body.text());
        if (parsed.message) return parsed.message;
      } catch {
        /* message générique */
      }
    }
    return body?.message || error?.message || 'Document indisponible.';
  }

  private async showToast(
    message: string,
    color: 'success' | 'danger' | 'primary' = 'primary'
  ) {
    const toast = await this.toastController.create({
      message: message,
      duration: 2000,
      color: color,
      position: 'bottom',
    });
    await toast.present();
  }
}
