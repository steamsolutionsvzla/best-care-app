// src/app/auth/recuperar/recuperar.page.ts
import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonIcon, IonButton, IonText, IonInput, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  mailOutline,
  lockOpenOutline,
  lockClosedOutline,
  keyOutline,
  eyeOutline,
  eyeOffOutline,
  arrowBackOutline,
  checkmarkCircleOutline,
  paperPlaneOutline,
} from 'ionicons/icons';
import { AuthService } from '../../core/services/auth.service';

type RecoveryStep = 'email' | 'otp' | 'reset' | 'done';

/**
 * Flujo de recuperación de contraseña en 3 pasos:
 * 1) Solicitar código OTP al correo (/patient/recovery/request)
 * 2) Validar código OTP (/patient/recovery/validate)
 * 3) Definir nueva contraseña (/patient/recovery/reset)
 */
@Component({
  selector: 'app-recuperar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonContent, IonIcon, IonButton, IonText, IonInput, IonSpinner],
  templateUrl: './recuperar.page.html',
  styleUrls: ['./recuperar.page.scss'],
})
export class RecuperarPage {
  email = '';
  otpCode = '';
  newPassword = '';
  confirmPassword = '';
  showPassword = false;
  showConfirmPassword = false;

  step = signal<RecoveryStep>('email');
  submitting = signal(false);
  errorMessage = signal('');

  constructor(
    private authService: AuthService,
    private router: Router,
  ) {
    addIcons({
      mailOutline,
      lockOpenOutline,
      lockClosedOutline,
      keyOutline,
      eyeOutline,
      eyeOffOutline,
      arrowBackOutline,
      checkmarkCircleOutline,
      paperPlaneOutline,
    });
  }

  async onRequestOtp() {
    this.errorMessage.set('');

    const correo = this.email.trim();
    if (!correo) {
      this.errorMessage.set('Ingresa tu correo electrónico.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      this.errorMessage.set('Ingresa un correo electrónico válido.');
      return;
    }

    this.submitting.set(true);
    try {
      const result = await this.authService.requestPasswordRecovery(correo);
      if (result.ok) {
        this.email = correo;
        this.step.set('otp');
      } else {
        this.errorMessage.set(result.error ?? 'No se pudo enviar el código. Intenta de nuevo.');
      }
    } catch {
      this.errorMessage.set('No se pudo conectar con el servidor. Intenta de nuevo.');
    } finally {
      this.submitting.set(false);
    }
  }

  async onValidateOtp() {
    this.errorMessage.set('');

    const otp = this.otpCode.trim();
    if (!otp) {
      this.errorMessage.set('Ingresa el código de verificación.');
      return;
    }

    this.submitting.set(true);
    try {
      const result = await this.authService.validateRecoveryOtp(this.email.trim(), otp);
      if (result.ok) {
        this.otpCode = otp;
        this.step.set('reset');
      } else {
        this.errorMessage.set(result.error ?? 'Código inválido o expirado.');
      }
    } catch {
      this.errorMessage.set('No se pudo conectar con el servidor. Intenta de nuevo.');
    } finally {
      this.submitting.set(false);
    }
  }

  async onResetPassword() {
    this.errorMessage.set('');

    if (!this.newPassword || !this.confirmPassword) {
      this.errorMessage.set('Completa ambos campos de contraseña.');
      return;
    }
    if (this.newPassword.length < 6) {
      this.errorMessage.set('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage.set('Las contraseñas no coinciden.');
      return;
    }

    this.submitting.set(true);
    try {
      const result = await this.authService.resetPasswordWithOtp(
        this.email.trim(),
        this.otpCode.trim(),
        this.newPassword,
      );
      if (result.ok) {
        this.newPassword = '';
        this.confirmPassword = '';
        this.step.set('done');
      } else {
        this.errorMessage.set(result.error ?? 'No se pudo cambiar la contraseña. Intenta de nuevo.');
      }
    } catch {
      this.errorMessage.set('No se pudo conectar con el servidor. Intenta de nuevo.');
    } finally {
      this.submitting.set(false);
    }
  }

  backToEmail() {
    this.errorMessage.set('');
    this.otpCode = '';
    this.step.set('email');
  }

  goToLogin() {
    this.router.navigateByUrl('/auth/login', { replaceUrl: true });
  }
}
