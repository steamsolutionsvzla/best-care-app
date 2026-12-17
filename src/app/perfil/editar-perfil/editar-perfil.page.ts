// src/app/perfil/editar-perfil/editar-perfil.page.ts
import { Component, ElementRef, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonContent,
  IonItem,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonIcon,
  IonSpinner,
  IonText,
  ActionSheetController,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cameraOutline,
  personOutline,
  callOutline,
  calendarOutline,
  idCardOutline,
  waterOutline,
  maleFemaleOutline,
  barbellOutline,
  swapVerticalOutline,
  mailOutline,
  imageOutline,
} from 'ionicons/icons';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { AuthService } from '../../core/services/auth.service';
import { PatientDataService } from '../../core/services/patient-data.service';
import { DocumentType, Gender } from '../../core/models/patient-profile.model';
import { BloodType } from '../../core/models/medical-record.model';
import { resizeImageToJpegDataUrl } from '../../core/utils/image.util';
import { DatePickerComponent } from '../../core/components/date-picker/date-picker.component';
import { PhoneInputComponent } from '../../core/components/phone-input/phone-input.component';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-editar-perfil',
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
    IonSelect,
    IonSelectOption,
    IonIcon,
    IonSpinner,
    IonText,
    DatePickerComponent,
    PhoneInputComponent,
  ],
  templateUrl: './editar-perfil.page.html',
  styleUrls: ['./editar-perfil.page.scss'],
})
export class EditarPerfilPage {
  @ViewChild('webFileInput') webFileInput?: ElementRef<HTMLInputElement>;

  // Datos de identidad (PatientProfile)
  firstName = '';
  lastName = '';
  phone = '';
  phoneValid = true;
  birthDate = '';
  gender: Gender = 'Other';
  documentType: DocumentType = 'V';
  documentId = '';
  avatarUrl = signal<string | undefined>(undefined);
  /** Foto con la que se abrió la pantalla; permite saber si cambió. */
  private originalAvatarUrl: string | undefined = undefined;

  // Cuenta
  email = '';
  /** Correo con el que se abrió la pantalla; sirve para saber si cambió. */
  private originalEmail = '';
  /** Cédula/tipo con que se abrió la pantalla; sirve para saber si cambió. */
  private originalDocumentId = '';
  private originalDocumentType: DocumentType = 'V';
  isEmailLocked = false;
  isDocumentLocked = false;

  // Datos médicos (MedicalRecord)
  bloodType: BloodType = 'O+';
  /** Peso en kg como texto del formulario ('' = sin registrar) */
  weight = '';
  /** Altura en centímetros como texto del formulario ('' = sin registrar) */
  height = '';

  readonly bloodTypes: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  /** Fuerza que los popover de ion-select midan según su contenido. */
  selectPopoverOptions = { size: 'auto' as const };

  submitting = signal(false);
  errorMessage = signal('');

  constructor(
    private authService: AuthService,
    private patientData: PatientDataService,
    private router: Router,
    private actionSheetController: ActionSheetController,
    private modalController: ModalController,
    private toastController: ToastController,
  ) {
    addIcons({
      arrowBackOutline,
      cameraOutline,
      personOutline,
      callOutline,
      calendarOutline,
      idCardOutline,
      waterOutline,
      maleFemaleOutline,
      barbellOutline,
      swapVerticalOutline,
      mailOutline,
      imageOutline,
    });

    // Precargar el formulario con los datos actuales del paciente.
    const profile = this.patientData.profile();
    const medicalRecord = this.patientData.medicalRecord();

    this.firstName = profile.firstName ?? '';
    this.lastName = profile.lastName ?? '';
    this.phone = profile.phoneNumber ?? '';
    this.birthDate = profile.birthDate ?? '';
    this.gender = profile.gender ?? 'Other';
    this.documentType = profile.documentType ?? 'V';
    this.documentId = profile.documentId ?? '';
    this.avatarUrl.set(profile.avatarUrl);
    this.originalAvatarUrl = profile.avatarUrl;

    this.email = this.authService.currentUser()?.email ?? '';
    this.originalEmail = this.email;

    this.originalDocumentId = this.documentId;
    this.originalDocumentType = this.documentType;
    this.isEmailLocked = Boolean(String(this.originalEmail).trim());
    this.isDocumentLocked = Boolean(String(this.originalDocumentId).trim());

    this.bloodType = medicalRecord.bloodType;
    this.weight = medicalRecord.weightKg != null ? String(medicalRecord.weightKg) : '';
    this.height = medicalRecord.heightM != null ? String(Math.round(medicalRecord.heightM * 100)) : '';
  }

  /** Texto -> número aceptando coma o punto decimal. `undefined` si está en blanco. */
  private parseOptionalDecimal(value: string): number | undefined {
    const raw = String(value ?? '').trim().replace(',', '.');
    return raw === '' ? undefined : Number(raw);
  }

  /**
   * Muestra opciones para tomar foto o elegir de la galería.
   * En nativo usa @capacitor/camera; en web usa <input type="file"> para
   * no depender de @ionic/pwa-elements.
   */
  async pickAvatar() {
    const sheet = await this.actionSheetController.create({
      header: 'Foto de perfil',
      buttons: [
        {
          text: 'Tomar foto',
          icon: 'camera-outline',
          handler: () => {
            void this.takeOrPickPhoto(CameraSource.Camera);
          },
        },
        {
          text: 'Elegir de la galería',
          icon: 'image-outline',
          handler: () => {
            void this.takeOrPickPhoto(CameraSource.Photos);
          },
        },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async takeOrPickPhoto(source: CameraSource) {
    if (!Capacitor.isNativePlatform()) {
      const input = this.webFileInput?.nativeElement;
      if (!input) return;
      if (source === CameraSource.Camera) {
        input.setAttribute('capture', 'environment');
      } else {
        input.removeAttribute('capture');
      }
      input.click();
      return;
    }

    try {
      const photo = await Camera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source,
        width: 512,
        height: 512,
      });
      if (!photo.dataUrl) return;

      this.avatarUrl.set(await resizeImageToJpegDataUrl(photo.dataUrl));
      this.errorMessage.set('');
    } catch (err) {
      // El usuario canceló el selector/cámara: no es un error.
      if (err instanceof Error && /cancel/i.test(err.message)) return;
      console.error('[BestCare][editar-perfil] no se pudo procesar la foto', err);
      this.errorMessage.set('No se pudo procesar la foto. Intenta con otra imagen.');
    }
  }

  async onWebFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      this.avatarUrl.set(await resizeImageToJpegDataUrl(file));
      this.errorMessage.set('');
    } catch (err) {
      console.error('[BestCare][editar-perfil] no se pudo procesar la foto', err);
      this.errorMessage.set('No se pudo procesar la foto. Intenta con otra imagen.');
    } finally {
      input.value = '';
    }
  }

  async onSave() {
    this.errorMessage.set('');

    const firstName = String(this.firstName ?? '').trim();
    const lastName = String(this.lastName ?? '').trim();
    if (!firstName || !lastName) {
      this.errorMessage.set('El nombre y el apellido son obligatorios.');
      return;
    }

    if (this.phone && !this.phoneValid) {
      this.errorMessage.set('Ingresa un teléfono válido para el país seleccionado.');
      return;
    }

    const weightKg = this.parseOptionalDecimal(this.weight);
    if (weightKg !== undefined && (!Number.isFinite(weightKg) || weightKg < 2 || weightKg > 500)) {
      this.errorMessage.set('Ingresa un peso válido en kilogramos (ej. 70).');
      return;
    }
    const heightCm = this.parseOptionalDecimal(this.height);
    if (heightCm !== undefined && (!Number.isInteger(heightCm) || heightCm < 30 || heightCm > 250)) {
      this.errorMessage.set('Ingresa una altura válida en centímetros (ej. 175).');
      return;
    }
    const heightM = heightCm !== undefined ? Number((heightCm / 100).toFixed(2)) : undefined;

    // Correo: solo se valida/envía si el usuario lo cambió.
    const newEmail = String(this.email ?? '').trim();
    const origEmail = String(this.originalEmail ?? '').trim();
    const emailChanged = newEmail !== '' && newEmail.toLowerCase() !== origEmail.toLowerCase();
    if (emailChanged && !EMAIL_REGEX.test(newEmail)) {
      this.errorMessage.set('Ingresa un correo válido.');
      return;
    }

    const token = this.authService.authToken();
    if (!token) {
      this.errorMessage.set('Tu sesión expiró. Vuelve a iniciar sesión.');
      return;
    }

    // La cédula solo se envía si el usuario la cambió.
    const docId = String(this.documentId ?? '').trim();
    const origDocId = String(this.originalDocumentId ?? '').trim();
    const documentChanged = docId !== origDocId || this.documentType !== this.originalDocumentType;
    const currentAvatar = this.avatarUrl();
    const avatarChanged = currentAvatar !== this.originalAvatarUrl;

    this.submitting.set(true);
    try {
      await this.patientData.updateProfile(token, {
        first_name: firstName,
        last_name: lastName,
        phone: String(this.phone ?? '').trim(),
        birth_date: this.birthDate,
        gender: this.gender,
        ...(documentChanged
          ? { document_type: this.documentType, document_id: docId }
          : {}),
        ...(emailChanged ? { correo: newEmail } : {}),
        blood_type: this.bloodType,
        weight_kg: weightKg,
        height_m: heightM,
      });

      // Mantener el correo de la sesión al día para que la UI y el próximo
      // precargado del formulario muestren el nuevo.
      if (emailChanged) {
        this.authService.currentUser.update((u) => (u ? { ...u, email: newEmail } : u));
        this.originalEmail = newEmail;
      }

      if (avatarChanged && currentAvatar) {
        try {
          await this.patientData.uploadAvatar(token, currentAvatar);
          this.originalAvatarUrl = currentAvatar;
        } catch (err) {
          console.error('[BestCare][editar-perfil] no se pudo guardar la foto en el servidor', err);
          throw new Error(
            err instanceof Error && err.message
              ? `Tus datos se guardaron, pero no se pudo guardar la foto: ${err.message}`
              : 'Tus datos se guardaron, pero no se pudo guardar la foto. Intenta de nuevo.',
          );
        }
      }

      const toast = await this.toastController.create({
        message: 'Tus datos se actualizaron correctamente.',
        duration: 2000,
        color: 'success',
        position: 'top',
      });
      await toast.present();

      await this.goBack();
    } catch (err) {
      console.error('[BestCare][editar-perfil] update falló', err);
      this.errorMessage.set(
        err instanceof Error && err.message
          ? err.message
          : 'No se pudieron guardar los cambios. Intenta de nuevo.',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  async goBack() {
    const topModal = await this.modalController.getTop();
    if (topModal) {
      await topModal.dismiss();
      return;
    }
    this.router.navigateByUrl('/tabs/perfil');
  }
}
