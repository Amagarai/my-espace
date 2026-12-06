import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonButton } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  mailOutline,
  lockClosedOutline,
  eyeOutline,
  eyeOffOutline,
  logInOutline,
  alertCircleOutline,
  arrowBackOutline,
  keyOutline,
} from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { FcmService } from '../services/fcm.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IonContent, IonIcon, IonButton, FormsModule],
})
export class LoginPage implements OnInit {
  showPassword: boolean = false;
  credentials = {
    email: '',
    password: '',
  };
  errorMessage: string = '';
  isLoading: boolean = false;
  mustChange = false;
  passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
  recovery: '' | 'request' | 'confirm' = '';
  recoveryEmail = '';
  recoveryCode = '';
  recoveryPassword = '';
  recoveryConfirm = '';
  infoMessage = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private fcmService: FcmService
  ) {
    addIcons({
      alertCircleOutline,
      mailOutline,
      lockClosedOutline,
      logInOutline,
      eyeOutline,
      eyeOffOutline,
      arrowBackOutline,
      keyOutline,
      logo: '../../assets/logo.svg',
    });
  }

  ngOnInit() {
    // La logique de vérification est maintenant gérée par le loginGuard
  }

  get formTitle(): string {
    if (this.mustChange) return 'Nouveau mot de passe';
    if (this.recovery === 'request') return 'Mot de passe oublié';
    if (this.recovery === 'confirm') return 'Nouveau mot de passe';
    return 'Bienvenue';
  }

  get formSubtitle(): string {
    if (this.mustChange)
      return 'Définissez un mot de passe personnel avant d’entrer.';
    if (this.recovery === 'request')
      return 'Indiquez votre identifiant. Un code sera envoyé si un compte existe.';
    if (this.recovery === 'confirm')
      return 'Saisissez le code reçu, puis choisissez un nouveau mot de passe.';
    return 'Connectez-vous pour consulter vos cours, notes et documents.';
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  async onLogin() {
    this.errorMessage = '';
    this.isLoading = true;

    // Validation des champs
    if (!this.credentials.email || !this.credentials.password) {
      this.errorMessage = 'Veuillez remplir tous les champs.';
      this.isLoading = false;
      return;
    }

    try {
      // Appel à l'API backend
      this.authService.login(this.credentials).subscribe({
        next: (response) => {
          // Vérifier si l'utilisateur a le rôle étudiant
          const roles = response.roles || [];
          const hasStudentRole = roles.some(
            (role: string) =>
              role === 'STUDENT' || role === 'ÉTUDIANT' || role === 'ETUDIANT'
          );

          // Vérifier si l'utilisateur a le droit de se connecter (seulement étudiants)
          if (!hasStudentRole) {
            this.errorMessage =
              "Vous n'avez pas les droits nécessaires pour accéder à cette application. Seuls les étudiants peuvent se connecter.";
            this.isLoading = false;
            return;
          }

          if (response.mustChangePassword) {
            this.mustChange = true;
            this.passwordForm.currentPassword = this.credentials.password;
            this.isLoading = false;
            return;
          }

          const studentDetail = {
            isLoggedIn: true,
            email: response.email,
            localId: response.localId,
            nom: response.nom,
            prenom: response.prenom,
            type: response.type,
            roles: response.roles,
            token: response.token,
            refreshToken: response.refreshToken,
            username: response.username,
            abonnementStatut: response.abonnementStatut,
            abonnementFin: response.abonnementFin,
            abonnementMessage: response.abonnementMessage,
          };

          // Sauvegarder l'objet dans localStorage avec la clé studentDetail
          localStorage.setItem('studentDetail', JSON.stringify(studentDetail));

          // L'inscription FCM requiert désormais le jeton de l'étudiant connecté.
          void this.fcmService.initializeAndRegister();

          // Rediriger vers tabs (page d'accueil)
          this.router.navigate(['/tabs/home']);

          this.isLoading = false;
        },
        error: (error) => {
          console.error('❌ Erreur de connexion complète:', error);
          console.error('Status:', error.status);
          console.error('Error body:', error.error);

          // Extraire le message d'erreur du backend
          let errorMsg = 'Email ou mot de passe incorrect.';

          if (error.error) {
            if (typeof error.error === 'string') {
              try {
                const parsedError = JSON.parse(error.error);
                errorMsg = parsedError.message || errorMsg;
              } catch (e) {
                errorMsg = error.error || errorMsg;
              }
            } else if (error.error.message) {
              errorMsg = error.error.message;
            } else if (error.error.error) {
              errorMsg = error.error.error;
            }
          } else if (error.message) {
            errorMsg = error.message;
          }

          this.errorMessage = errorMsg;
          this.isLoading = false;
        },
      });
    } catch (error) {
      console.error('Erreur lors de la connexion:', error);
      this.errorMessage = 'Une erreur est survenue. Veuillez réessayer.';
      this.isLoading = false;
    }
  }

  onChangeRequiredPassword() {
    this.errorMessage = '';
    if (
      this.passwordForm.newPassword.length < 8 ||
      this.passwordForm.newPassword !== this.passwordForm.confirmPassword
    ) {
      this.errorMessage =
        'Le nouveau mot de passe doit avoir au moins 8 caractères et correspondre à la confirmation.';
      return;
    }
    this.isLoading = true;
    this.authService
      .changePassword({
        currentPassword: this.passwordForm.currentPassword,
        newPassword: this.passwordForm.newPassword,
      })
      .subscribe({
        next: () => {
          this.mustChange = false;
          this.credentials.password = '';
          this.passwordForm = {
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          };
          this.errorMessage =
            'Mot de passe enregistré. Connectez-vous avec le nouveau mot de passe.';
          this.isLoading = false;
        },
        error: (error) => {
          this.errorMessage =
            error.error?.message || 'Impossible de changer le mot de passe.';
          this.isLoading = false;
        },
      });
  }

  onForgotPassword() {
    this.errorMessage = '';
    this.infoMessage = '';
    this.recovery = 'request';
    this.recoveryEmail = this.credentials.email;
  }

  backToLogin() {
    this.recovery = '';
    this.recoveryCode = '';
    this.recoveryPassword = '';
    this.recoveryConfirm = '';
    this.errorMessage = '';
    this.infoMessage = '';
  }

  onRequestReset() {
    this.errorMessage = '';
    this.infoMessage = '';
    if (!this.recoveryEmail.trim()) {
      this.errorMessage = 'Indiquez votre email ou identifiant.';
      return;
    }
    this.isLoading = true;
    this.authService.forgotPassword(this.recoveryEmail.trim()).subscribe({
      next: (response) => {
        this.infoMessage = response.message;
        this.recovery = 'confirm';
        this.isLoading = false;
      },
      error: () => {
        this.infoMessage =
          'Si un compte existe, un code a été envoyé à l’adresse associée.';
        this.recovery = 'confirm';
        this.isLoading = false;
      },
    });
  }

  onConfirmReset() {
    this.errorMessage = '';
    this.infoMessage = '';
    if (
      this.recoveryPassword.length < 8 ||
      this.recoveryPassword !== this.recoveryConfirm
    ) {
      this.errorMessage =
        'Le nouveau mot de passe doit avoir au moins 8 caractères et correspondre à la confirmation.';
      return;
    }
    this.isLoading = true;
    this.authService
      .resetPassword({
        email: this.recoveryEmail.trim(),
        code: this.recoveryCode.trim(),
        newPassword: this.recoveryPassword,
      })
      .subscribe({
        next: () => {
          this.recovery = '';
          this.credentials.password = '';
          this.recoveryCode = '';
          this.recoveryPassword = '';
          this.recoveryConfirm = '';
          this.infoMessage =
            'Mot de passe enregistré. Connectez-vous avec le nouveau mot de passe.';
          this.isLoading = false;
        },
        error: (error) => {
          this.errorMessage =
            error.error?.message ||
            'Impossible de réinitialiser le mot de passe.';
          this.isLoading = false;
        },
      });
  }
}
