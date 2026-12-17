// src/app/perfil/cambiar-contrasena/cambiar-contrasena.page.ts
import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonContent,
  IonItem,
  IonInput,
  IonIcon,
  IonSpinner,
  IonText,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowBackOutline, lockClosedOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { AuthService } from '../../core/services/auth.service';

const MIN_PASSWORD_LENGTH = 6;

@Component({
  selector: 'app-cambiar-contrasena',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonItem,
    IonInput,
    IonIcon,
    IonSpinner,
    IonText,
  ],
  templateUrl: './cambiar-contrasena.page.html',
  styleUrls: ['./cambiar-contrasena.page.scss'],
})
export class CambiarContrasenaPage {
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
  showOldPassword = false;
  showPassword = false;
  showConfirmPassword = false;

  submitting = signal(false);
  errorMessage = signal('');

  constructor(
    private authService: AuthService,
    private modalController: ModalController,
    private toastController: ToastController,
  ) {
    addIcons({ arrowBackOutline, lockClosedOutline, eyeOutline, eyeOffOutline });
  }

  async onSave() {
    this.errorMessage.set('');

    if (!this.oldPassword || !this.newPassword || !this.confirmPassword) {
      this.errorMessage.set('Completa todos los campos para continuar.');
      return;
    }
    if (this.newPassword.length < MIN_PASSWORD_LENGTH) {
      this.errorMessage.set(`La contraseña nueva debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage.set('Las contraseñas no coinciden.');
      return;
    }

    this.submitting.set(true);
    try {
      const res = await this.authService.changePassword(this.oldPassword, this.newPassword);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'No se pudo actualizar la contraseña. Intenta de nuevo.');
        return;
      }

      this.oldPassword = '';
      this.newPassword = '';
      this.confirmPassword = '';

      const toast = await this.toastController.create({
        message: 'Contraseña actualizada correctamente.',
        duration: 2000,
        color: 'success',
        position: 'top',
      });
      await toast.present();

      await this.goBack();
    } catch (err) {
      console.error('[BestCare][cambiar-contrasena] change-password falló', err);
      this.errorMessage.set('No se pudo actualizar la contraseña. Intenta de nuevo.');
    } finally {
      this.submitting.set(false);
    }
  }

  async goBack() {
    await this.modalController.dismiss();
  }
}
