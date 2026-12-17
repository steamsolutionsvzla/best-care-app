// src/app/inicio/inicio.page.ts
import { Component, ElementRef, ViewChild, computed, effect, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonModal,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  qrCodeOutline,
  expandOutline,
  warningOutline,
  chevronForward,
  medicalOutline,
  documentTextOutline,
  addOutline,
  closeOutline,
  pulseOutline,
  medkitOutline,
  callOutline,
  checkmark,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { toDataURL } from 'qrcode';
import { PatientDataService } from '../core/services/patient-data.service';
import { EditarPerfilPage } from '../perfil/editar-perfil/editar-perfil.page';
import { buildPatientCardUrl } from '../core/utils/patient-qr.util';

type ProfileTab = 'datos' | 'alergias' | 'medicamentos' | 'diagnosticos' | 'contactos';

interface ProfileTabDef {
  value: ProfileTab;
  label: string;
  icon: string;
  /** Reutiliza la misma paleta que .list-item-icon (danger/success/primary/info). */
  colorClass: 'danger' | 'success' | 'primary' | 'info';
}

interface HomeBanner {
  title: string;
  subtitle: string;
  cta: string;
  route: string;
  theme: 'clinical' | 'centers' | 'record';
  icon: string;
}

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    IonContent,
    IonIcon,
    IonModal,
  ],
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
})
export class InicioPage {
  @ViewChild('bannerSlider') bannerSlider?: ElementRef<HTMLDivElement>;

  readonly banners: HomeBanner[] = [
    {
      title: 'Exámenes clínicos anuales',
      subtitle: 'Tienes análisis de rutina recomendados pendientes.',
      cta: 'Agendar cita',
      route: '',
      theme: 'clinical',
      icon: 'pulse-outline',
    },
    {
      title: 'Red de centros Best Care',
      subtitle: 'Encuentra clínicas y laboratorios cercanos a ti.',
      cta: 'Ver centros',
      route: '',
      theme: 'centers',
      icon: 'medkit-outline',
    },
    {
      title: 'Tu ficha médica al día',
      subtitle: 'Mantén tus datos y contactos siempre actualizados.',
      cta: 'Editar perfil',
      route: '',
      theme: 'record',
      icon: 'shield-checkmark-outline',
    },
  ];

  activeBanner = signal(0);

  /** Tarjetas del grid "Gestionar datos". */
  readonly profileTabs: ProfileTabDef[] = [
    { value: 'alergias', label: 'Mis alergias', icon: 'warning-outline', colorClass: 'danger' },
    { value: 'medicamentos', label: 'Mis medicamentos', icon: 'medical-outline', colorClass: 'success' },
    { value: 'diagnosticos', label: 'Mis diagnósticos', icon: 'document-text-outline', colorClass: 'primary' },
    { value: 'contactos', label: 'Mis contactos', icon: 'call-outline', colorClass: 'info' },
  ];

  profile = this.patientData.profile;
  record = this.patientData.medicalRecord;
  age = this.patientData.age;

  fullName = computed(() => `${this.profile().firstName} ${this.profile().lastName}`.trim());
  hasProfileData = computed(() => Boolean(this.profile().firstName.trim() || this.profile().lastName.trim()));

  // ===== QR de emergencia (tarjeta principal) =====
  private isOpeningModal = false;
  isQrOpen = signal(false);
  qrDataUrl = signal<string | null>(null);
  qrError = signal('');

  private qrPayload = computed(() => buildPatientCardUrl(this.profile().qrSecureToken));
  /** Evita que una generación async vieja pise el QR de un perfil más reciente. */
  private qrRequestId = 0;

  constructor(
    private patientData: PatientDataService,
    private router: Router,
    private modalController: ModalController,
  ) {
    addIcons({
      qrCodeOutline,
      expandOutline,
      warningOutline,
      chevronForward,
      medicalOutline,
      documentTextOutline,
      addOutline,
      closeOutline,
      pulseOutline,
      medkitOutline,
      callOutline,
      checkmark,
      shieldCheckmarkOutline,
    });

    effect(() => {
      const payload = this.qrPayload();
      void this.generateQr(payload);
    });
  }

  /** Al tocar la tarjeta de MediCard, abre el editor de perfil en modal fullscreen. */
  async goToEditProfile() {
    if (this.isOpeningModal) return;
    this.isOpeningModal = true;
    try {
      if (await this.modalController.getTop()) return;
      const modal = await this.modalController.create({
        component: EditarPerfilPage,
        cssClass: 'bc-fullscreen-modal',
      });
      await modal.present();
    } finally {
      this.isOpeningModal = false;
    }
  }

  /** Al tocar una tarjeta del grid, abre el editor de perfil o navega al listado hijo. */
  openSegment(tab: ProfileTab) {
    if (tab === 'datos') {
      void this.goToEditProfile();
      return;
    }
    void this.router.navigate(['/tabs/inicio', tab]);
  }

  onBannerScroll(event: Event) {
    const el = event.target as HTMLElement;
    const step = el.clientWidth * 0.86;
    if (step > 0) {
      const idx = Math.round(el.scrollLeft / step);
      this.activeBanner.set(Math.max(0, Math.min(idx, this.banners.length - 1)));
    }
  }

  scrollToBanner(index: number) {
    const el = this.bannerSlider?.nativeElement;
    if (!el) return;
    const step = el.clientWidth * 0.86;
    el.scrollTo({ left: index * step, behavior: 'smooth' });
    this.activeBanner.set(index);
  }

  openBanner(banner: HomeBanner) {
    this.router.navigateByUrl(banner.route);
  }

  /** Texto "X registradas/activos" que se muestra bajo cada tarjeta. */
  countLabel(tab: ProfileTab): string {
    switch (tab) {
      case 'datos': {
        const p = this.profile();
        return p.firstName && p.lastName ? 'Completos' : 'Por completar';
      }
      case 'alergias': {
        const n = this.record().allergies.length;
        return `${n} registrada${n === 1 ? '' : 's'}`;
      }
      case 'medicamentos': {
        const n = this.record().currentMedications.length;
        return `${n} activo${n === 1 ? '' : 's'}`;
      }
      case 'diagnosticos': {
        const n = this.record().diagnoses.length;
        return `${n} registrado${n === 1 ? '' : 's'}`;
      }
      case 'contactos': {
        const n = this.record().emergencyContacts.length;
        return `${n} contacto${n === 1 ? '' : 's'}`;
      }
    }
  }

  private async generateQr(payload: string | null = this.qrPayload()) {
    const requestId = ++this.qrRequestId;
    this.qrError.set('');
    if (!payload) {
      this.qrDataUrl.set(null);
      this.qrError.set('Tu código QR se habilitará cuando tu perfil se sincronice con el servidor.');
      return;
    }
    try {
      const url = await toDataURL(payload, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 320,
        color: { dark: '#0B1F3A', light: '#FFFFFF' },
      });
      if (requestId !== this.qrRequestId) return;
      this.qrDataUrl.set(url);
    } catch (err) {
      if (requestId !== this.qrRequestId) return;
      console.error('[BestCare][generateQr] no se pudo generar el código QR', err);
      this.qrDataUrl.set(null);
      this.qrError.set('No se pudo generar el código. Intenta de nuevo.');
    }
  }

  async openQr() {
    this.isQrOpen.set(true);
    if (!this.qrDataUrl()) {
      await this.generateQr();
    }
  }

  closeQr() {
    this.isQrOpen.set(false);
  }
}
