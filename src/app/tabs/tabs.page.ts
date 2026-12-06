import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import {
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  home,
  calendar,
  statsChart,
  person,
  document,
  warningOutline,
} from 'ionicons/icons';
import { AuthService, subscriptionBanner } from '../services/auth.service';

@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, FormsModule],
})
export class TabsPage implements OnInit {
  lectureSeule = false;
  abonnementTitre = '';
  abonnementMessage = '';

  constructor(private authService: AuthService) {
    addIcons({ home, calendar, statsChart, document, person, warningOutline });
  }

  ngOnInit() {
    try {
      const detail = JSON.parse(localStorage.getItem('studentDetail') || '{}');
      this.applySubscription(detail);
    } catch {
      this.lectureSeule = false;
    }
    this.authService.getSubscriptionStatus().subscribe({
      next: (status) => this.applySubscription(status),
      error: () => {
        /* conserver le statut déjà en session */
      },
    });
  }

  private applySubscription(detail: {
    abonnementStatut?: string | null;
    abonnementFin?: string | null;
    abonnementMessage?: string | null;
  }) {
    const banner = subscriptionBanner(
      detail.abonnementStatut,
      detail.abonnementFin,
      detail.abonnementMessage
    );
    this.lectureSeule = banner.lectureSeule;
    this.abonnementTitre = banner.titre;
    this.abonnementMessage = banner.message;
  }
}
