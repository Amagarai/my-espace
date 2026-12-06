import { RouterLink } from '@angular/router';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  camera,
  checkmarkCircle,
  school,
  book,
  calendar,
  mail,
  call,
  location,
  calendarOutline,
  star,
  documentText,
  notificationsOutline,
  lockClosedOutline,
  languageOutline,
  helpCircleOutline,
  logOutOutline,
  createOutline,
  chevronForward,
  timeOutline,
} from 'ionicons/icons';
import { StudentService, TuitionBalance } from '../services/student.service';
import { AuthService } from '../services/auth.service';
import { FcmService } from '../services/fcm.service';
import { MotDePasseComponent } from './mot-de-passe/mot-de-passe.component';

interface Student {
  firstName: string;
  lastName: string;
  studentId: string;
  level: string;
  major: string;
  academicYear: string;
  email: string;
  phone: string;
  address: string;
  birthDate: string;
}

@Component({
  selector: 'app-profil',
  templateUrl: './profil.page.html',
  styleUrls: ['./profil.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    IonContent,
    IonIcon,
    CommonModule,
    FormsModule,
    RouterLink,
    MotDePasseComponent,
  ],
})
export class ProfilPage {
  student: Student = {
    firstName: '',
    lastName: '',
    studentId: '',
    level: '',
    major: '',
    academicYear: '',
    email: '',
    phone: '',
    address: '',
    birthDate: '',
  };

  balance: TuitionBalance | null = null;
  balanceError = '';
  balanceLoading = false;
  private balanceRequest = 0;
  enrolled: boolean | null = null;
  studentLocalId: string = '';
  studentInitials: string = '';
  photoUrl: string | null = null;
  isLoadingProfile: boolean = false;
  moyenneGenerale: number = 0;
  nombreCours: number = 0;
  nombreNotes: number = 0;
  showPassword = false;

  constructor(
    private studentService: StudentService,
    private auth: AuthService,
    private fcm: FcmService
  ) {
    addIcons({
      camera,
      checkmarkCircle,
      school,
      book,
      calendar,
      createOutline,
      mail,
      call,
      location,
      calendarOutline,
      star,
      documentText,
      notificationsOutline,
      chevronForward,
      lockClosedOutline,
      languageOutline,
      helpCircleOutline,
      logOutOutline,
      timeOutline,
    });
  }

  async logout() {
    await this.fcm.unregister();
    this.auth.logout().subscribe();
  }

  ionViewWillEnter() {
    this.showPassword = false;
    ++this.balanceRequest;
    this.balanceLoading = false;
    this.enrolled = null;
    this.studentLocalId = '';
    this.balance = null;
    this.balanceError = '';
    this.loadStudentProfile();
  }

  loadStudentProfile() {
    // Récupérer l'ID de l'étudiant depuis localStorage
    const studentDetailStr = localStorage.getItem('studentDetail');
    if (!studentDetailStr) {
      console.error('Aucune donnée de session trouvée');
      return;
    }

    try {
      const studentDetail = JSON.parse(studentDetailStr);
      if (studentDetail.isLoggedIn && studentDetail.localId) {
        this.studentLocalId = studentDetail.localId;
        this.photoUrl =
          this.studentService.cachedPhotoUrl(this.studentLocalId) ||
          this.photoUrl;

        // Remplir les informations de base depuis localStorage
        this.student.firstName = studentDetail.prenom || '';
        this.student.lastName = studentDetail.nom || '';
        this.student.email = studentDetail.email || '';
        this.student.studentId =
          studentDetail.username || studentDetail.localId || '';
        this.studentInitials = this.getInitials(
          studentDetail.prenom || '',
          studentDetail.nom || ''
        );

        // Charger les données complètes depuis le backend
        this.loadFullStudentData();
      }
    } catch (error) {
      console.error('Erreur lors de la lecture des données de session:', error);
    }
  }

  loadFullStudentData() {
    if (!this.studentLocalId) return;

    this.isLoadingProfile = true;

    // Charger les informations complètes du profil
    this.studentService.getStudentProfile(this.studentLocalId).subscribe({
      next: (profileData) => {
        // Mettre à jour les informations de l'étudiant
        this.student.firstName = profileData.prenom || '';
        this.student.lastName = profileData.nom || '';
        this.student.email = profileData.email || '';
        this.student.studentId =
          profileData.idNum || profileData.username || '';
        this.student.phone = profileData.numero || '';
        this.student.level = profileData.niveau || '';
        this.student.major = profileData.filiere || '';
        this.student.academicYear = profileData.anneeAcademique || '';
        this.enrolled = profileData.inscrit;
        this.photoUrl = this.studentService.rememberPhoto(
          this.studentLocalId,
          profileData.photo,
          profileData.photoUrl
        );
        if (this.enrolled) this.loadBalance();
        else {
          this.balance = null;
          this.balanceError =
            'En attente de réinscription : aucune année en cours.';
        }

        // Formater la date de naissance
        this.student.birthDate = profileData.dateOfBirth
          ? this.formatDate(profileData.dateOfBirth)
          : '';

        // Mettre à jour les initiales
        this.studentInitials = this.getInitials(
          profileData.prenom || '',
          profileData.nom || ''
        );

        this.isLoadingProfile = false;
      },
      error: (error) => {
        console.error('Erreur lors du chargement du profil:', error);
        this.isLoadingProfile = false;
      },
    });

    // Charger les données du dashboard pour avoir les statistiques
    this.studentService.getDashboardData(this.studentLocalId).subscribe({
      next: (dashboardData) => {
        this.moyenneGenerale = dashboardData.moyenneGenerale || 0;
        this.nombreCours = dashboardData.nombreCoursAujourdHui || 0;
      },
      error: (error) => {
        console.error(
          'Erreur lors du chargement des données du dashboard:',
          error
        );
      },
    });

    // Charger le nombre total de notes
    this.studentService.getRecentNotes(this.studentLocalId).subscribe({
      next: (notes) => {
        this.nombreNotes = notes ? notes.length : 0;
      },
      error: (error) => {
        console.error('Erreur lors du chargement des notes:', error);
      },
    });
  }

  loadBalance() {
    if (!this.studentLocalId || this.enrolled === false) return;
    const token = ++this.balanceRequest;
    this.balance = null;
    this.balanceLoading = true;
    this.balanceError = '';
    this.studentService.getTuitionBalance(this.studentLocalId).subscribe({
      next: (balance) => {
        if (token !== this.balanceRequest) return;
        this.balance = balance;
        this.balanceLoading = false;
      },
      error: () => {
        if (token !== this.balanceRequest) return;
        this.balanceLoading = false;
        this.balanceError = 'Situation financière indisponible.';
      },
    });
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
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

  getInitials(prenom: string, nom: string): string {
    const firstInitial =
      prenom && prenom.length > 0 ? prenom.charAt(0).toUpperCase() : '';
    const lastInitial =
      nom && nom.length > 0 ? nom.charAt(0).toUpperCase() : '';
    return firstInitial + lastInitial || 'E';
  }
}
