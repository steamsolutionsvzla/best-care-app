// src/app/splash/splash-screen.component.ts
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { medicalOutline } from 'ionicons/icons';

/**
 * Splash de bienvenida mostrado mientras arranca la app (carga de Angular
 * + validación de sesión). Se oculta con un fundido controlado por
 * AppComponent a través del input `hide`.
 */
@Component({
  selector: 'app-splash-screen',
  standalone: true,
  imports: [CommonModule, IonIcon],
  template: `
    <div class="splash" [class.splash--hide]="hide">
      <div class="splash__mark">
         <img width="350" src="assets/imgs/logo_white.webp" alt="Logo">
      </div>
     
      <p class="splash__subtitle">Tu información médica un clic más cerca</p>
      <div class="splash__spinner"><span></span><span></span><span></span></div>
    </div>
  `,
  styleUrls: ['./splash-screen.component.scss'],
})
export class SplashScreenComponent {
  @Input() hide = false;

  constructor() {
    addIcons({ medicalOutline });
  }
}
