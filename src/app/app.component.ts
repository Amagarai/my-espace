import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { FcmService } from './services/fcm.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent implements OnInit {
  constructor(private fcmService: FcmService) {}

  async ngOnInit() {
    await this.fcmService.watchLifecycle();
    await this.fcmService.initializeAndRegister();
  }
}
