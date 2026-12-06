import {
  Component,
  EventEmitter,
  Output,
  ChangeDetectionStrategy,
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, checkmarkOutline } from 'ionicons/icons';
import { AuthService } from '../../services/auth.service';
import { FcmService } from '../../services/fcm.service';

@Component({
  selector: 'app-mot-de-passe',
  standalone: true,
  imports: [FormsModule, IonIcon],
  templateUrl: './mot-de-passe.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './mot-de-passe.component.scss',
})
export class MotDePasseComponent {
  @Output() back = new EventEmitter<void>();
  form = { currentPassword: '', newPassword: '', confirmPassword: '' };
  error = '';
  busy = false;

  constructor(private auth: AuthService, private fcm: FcmService) {
    addIcons({ closeOutline, checkmarkOutline });
  }

  valid() {
    return !!(
      this.form.currentPassword &&
      this.form.newPassword &&
      this.form.confirmPassword &&
      this.form.newPassword.length >= 8 &&
      this.form.newPassword === this.form.confirmPassword
    );
  }

  async save() {
    if (this.busy) return;
    if (!this.valid()) {
      this.error =
        'Veuillez remplir tous les champs. Le nouveau mot de passe doit contenir au moins 8 caractères.';
      return;
    }
    if (this.form.newPassword !== this.form.confirmPassword) {
      this.error = 'Les mots de passe ne correspondent pas.';
      return;
    }
    this.busy = true;
    this.error = '';
    await this.fcm.unregister();
    this.auth
      .changePassword({
        currentPassword: this.form.currentPassword,
        newPassword: this.form.newPassword,
      })
      .subscribe({
        next: () => {
          this.busy = false;
        },
        error: (err) => {
          this.busy = false;
          this.error =
            err.error?.message ||
            'Impossible de changer le mot de passe. Veuillez réessayer.';
        },
      });
  }
}
