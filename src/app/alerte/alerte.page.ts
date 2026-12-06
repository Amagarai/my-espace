import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  calendar,
  documentText,
  megaphoneOutline,
  informationCircleOutline,
  schoolOutline,
  trophyOutline,
  arrowBack,
} from 'ionicons/icons';
import { AlerteEtudiantDTO, StudentService } from '../services/student.service';

interface Notification {
  id: string;
  type: 'examen' | 'note' | 'evenement' | 'info' | 'autre';
  title: string;
  message: string;
  time: string;
  dateObj: Date;
  read: boolean;
}

@Component({
  selector: 'app-alerte',
  templateUrl: './alerte.page.html',
  styleUrls: ['./alerte.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IonContent, IonIcon, FormsModule],
})
export class AlertePage implements OnInit {
  selectedFilter = 'all';
  notifications: Notification[] = [];
  isLoading = false;
  loadError = false;
  unread = 0;
  page = 0;
  total = 0;
  private readonly pageSize = 20;
  private studentLocalId = '';

  constructor(private router: Router, private studentService: StudentService) {
    addIcons({
      'notifications-outline': notificationsOutline,
      calendar: calendar,
      'document-text': documentText,
      'megaphone-outline': megaphoneOutline,
      'information-circle-outline': informationCircleOutline,
      'school-outline': schoolOutline,
      'trophy-outline': trophyOutline,
      'arrow-back': arrowBack,
    });
  }

  ngOnInit() {
    try {
      const session = JSON.parse(localStorage.getItem('studentDetail') || '{}');
      this.studentLocalId = session.isLoggedIn ? session.localId || '' : '';
    } catch {
      this.studentLocalId = '';
    }
    this.loadNotifications();
  }

  ionViewWillEnter() {
    if (this.studentLocalId) this.loadNotifications();
  }

  loadNotifications() {
    if (!this.studentLocalId) return;
    this.page = 0;
    this.isLoading = true;
    this.loadError = false;
    this.studentService
      .getAlertesHistorique(this.studentLocalId, 0, this.pageSize)
      .subscribe({
        next: (data) => {
          this.notifications = (data.items || []).map((item) =>
            this.fromApi(item)
          );
          this.total = data.total;
          this.unread = data.unread;
          this.isLoading = false;
        },
        error: () => {
          this.notifications = [];
          this.loadError = true;
          this.isLoading = false;
        },
      });
  }

  loadMore() {
    if (!this.studentLocalId || this.notifications.length >= this.total) return;
    this.studentService
      .getAlertesHistorique(this.studentLocalId, this.page + 1, this.pageSize)
      .subscribe({
        next: (data) => {
          this.page += 1;
          this.notifications = this.notifications.concat(
            (data.items || []).map((item) => this.fromApi(item))
          );
          this.total = data.total;
          this.unread = data.unread;
        },
      });
  }

  markRead(notification: Notification) {
    if (!this.studentLocalId || notification.read) return;
    this.studentService
      .markAlerteRead(this.studentLocalId, notification.id)
      .subscribe({
        next: () => {
          notification.read = true;
          this.unread = Math.max(0, this.unread - 1);
        },
      });
  }

  markAllRead() {
    if (!this.studentLocalId || this.unread === 0) return;
    this.studentService.markAllAlertesRead(this.studentLocalId).subscribe({
      next: () => {
        this.notifications.forEach((item) => (item.read = true));
        this.unread = 0;
      },
    });
  }

  private fromApi(item: AlerteEtudiantDTO): Notification {
    const rawType = (item.typeAlerte || item.annonceType || '').toLowerCase();
    const type: Notification['type'] = rawType.includes('examen')
      ? 'examen'
      : rawType.includes('note')
      ? 'note'
      : rawType.includes('event')
      ? 'evenement'
      : rawType.includes('info')
      ? 'info'
      : 'autre';
    const parsedDate = item.createdAt ? new Date(item.createdAt) : new Date(0);
    const dateObj = Number.isNaN(parsedDate.getTime())
      ? new Date(0)
      : parsedDate;
    return {
      id: item.localId,
      type,
      title: item.title || item.annonceTitre || 'Information',
      message: item.description || item.annonceContenu || '',
      time: item.createdAt ? dateObj.toLocaleString('fr-FR') : '',
      dateObj,
      read: !!item.read,
    };
  }

  get filteredNotifications(): Notification[] {
    const byType =
      this.selectedFilter === 'all'
        ? this.notifications
        : this.selectedFilter === 'unread'
        ? this.notifications.filter((item) => !item.read)
        : this.notifications.filter(
            (item) => item.type === this.selectedFilter
          );
    return byType;
  }

  get hasMore(): boolean {
    return this.notifications.length < this.total;
  }

  getNotificationIcon(type: string): string {
    switch (type) {
      case 'examen':
        return 'school-outline';
      case 'note':
        return 'trophy-outline';
      case 'evenement':
        return 'calendar';
      case 'info':
        return 'information-circle-outline';
      default:
        return 'notifications-outline';
    }
  }

  goBack() {
    this.router.navigate(['/tabs/home']);
  }
}
