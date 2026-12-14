// src/app/inicio/historial-detalle/historial-detalle.page.ts
import { Component, computed, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  alertCircle,
  alertCircleOutline,
  arrowBackOutline,
  callOutline,
  closeOutline,
  documentTextOutline,
  medicalOutline,
  medkitOutline,
  peopleOutline,
  personOutline,
  pulseOutline,
  shieldCheckmarkOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { PatientDataService } from '../../core/services/patient-data.service';
import { AuthService } from '../../core/services/auth.service';
import { DatePickerComponent } from '../../core/components/date-picker/date-picker.component';
import { PhoneInputComponent } from '../../core/components/phone-input/phone-input.component';
import {
  Allergy,
  AllergySeverity,
  CurrentMedication,
  Diagnosis,
  EmergencyContactEntry,
} from '../../core/models/medical-record.model';

export type HistorialSegment = 'alergias' | 'medicamentos' | 'diagnosticos' | 'contactos';

const ALLERGY_SEVERITY_CLASS: Record<AllergySeverity, string> = {
  leve: 'success',
  moderada: 'warning',
  severa: 'danger',
};

const SEGMENT_META: Record<
  HistorialSegment,
  { title: string; subtitle: string; addLabel: string; emptyText: string; icon: string }
> = {
  alergias: {
    title: 'Mis alergias',
    subtitle: 'Registra tus alergias a medicamentos, alimentos u otros.',
    addLabel: 'Agregar alergia',
    emptyText: 'Sin alergias\nregistradas',
    icon: 'alert-circle-outline',
  },
  medicamentos: {
    title: 'Mis medicamentos',
    subtitle: 'Registra los medicamentos que estás tomando actualmente.',
    addLabel: 'Agregar medicamento',
    emptyText: 'Sin medicamentos\nregistrados',
    icon: 'medical-outline',
  },
  diagnosticos: {
    title: 'Mis diagnósticos',
    subtitle: 'Registra tus diagnósticos médicos actuales o previos.',
    addLabel: 'Agregar diagnóstico',
    emptyText: 'Sin diagnósticos\nregistrados',
    icon: 'document-text-outline',
  },
  contactos: {
    title: 'Mis contactos de emergencia',
    subtitle: 'Registra a las personas a contactar en caso de emergencia.',
    addLabel: 'Agregar contacto de emergencia',
    emptyText: 'Sin contactos\nregistrados',
    icon: 'call-outline',
  },
};

@Component({
  selector: 'app-historial-detalle',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonIcon,
    IonModal,
    DatePickerComponent,
    PhoneInputComponent,
  ],
  templateUrl: './historial-detalle.page.html',
  styleUrls: ['./historial-detalle.page.scss'],
})
export class HistorialDetallePage {
  segment = signal<HistorialSegment>('alergias');
  meta = computed(() => SEGMENT_META[this.segment()]);
  record = this.patientData.medicalRecord;
  hasItems = computed(() => {
    const r = this.record();
    switch (this.segment()) {
      case 'alergias': return r.allergies.length > 0;
      case 'medicamentos': return r.currentMedications.length > 0;
      case 'diagnosticos': return r.diagnoses.length > 0;
      case 'contactos': return r.emergencyContacts.length > 0;
    }
  });

  isFormOpen = signal(false);
  formError = signal('');

  // Alergia
  newAllergyName = '';
  newAllergySeverity: AllergySeverity = 'moderada';
  newAllergyReaction = '';
  newAllergyNotes = '';

  // Medicamento
  newMedicationName = '';
  newMedicationDosage = '';
  newMedicationFrequency = '';
  newMedicationNotes = '';

  // Diagnóstico
  newDiagnosisName = '';
  newDiagnosisStatus: Diagnosis['status'] = 'activo';
  newDiagnosisDate = '';
  newDiagnosisNotes = '';

  // Contacto de emergencia
  newContactName = '';
  newContactRelationship = '';
  newContactPhone = '';
  newContactPhoneValid = true;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private patientData: PatientDataService,
    private authService: AuthService,
    private alertController: AlertController,
  ) {
    addIcons({
      arrowBackOutline,
      addCircleOutline,
      alertCircle,
      alertCircleOutline,
      callOutline,
      closeOutline,
      documentTextOutline,
      medicalOutline,
      medkitOutline,
      peopleOutline,
      personOutline,
      pulseOutline,
      shieldCheckmarkOutline,
      timeOutline,
      trashOutline,
    });

    const seg = this.route.snapshot.paramMap.get('segment') as HistorialSegment | null;
    if (seg && seg in SEGMENT_META) {
      this.segment.set(seg);
    }
  }

  goBack() {
    this.router.navigateByUrl('/tabs/inicio');
  }

  callContact(phone: string) {
    const clean = phone.replace(/[^\d+]/g, '');
    if (clean) window.open(`tel:${clean}`, '_system');
  }

  allergyColorClass(severity?: AllergySeverity): string {
    return ALLERGY_SEVERITY_CLASS[severity ?? 'severa'];
  }

  openFormModal() {
    this.resetForms();
    this.isFormOpen.set(true);
  }

  closeFormModal() {
    this.isFormOpen.set(false);
  }

  private resetForms() {
    this.formError.set('');
    this.newAllergyName = '';
    this.newAllergySeverity = 'moderada';
    this.newAllergyReaction = '';
    this.newAllergyNotes = '';
    this.newMedicationName = '';
    this.newMedicationDosage = '';
    this.newMedicationFrequency = '';
    this.newMedicationNotes = '';
    this.newDiagnosisName = '';
    this.newDiagnosisStatus = 'activo';
    this.newDiagnosisDate = '';
    this.newDiagnosisNotes = '';
    this.newContactName = '';
    this.newContactRelationship = '';
    this.newContactPhone = '';
    this.newContactPhoneValid = true;
  }

  private async sync() {
    try {
      await this.patientData.persistMedicalRecord(this.authService.authToken());
    } catch (err) {
      console.error('[BestCare][historial] fallo al sincronizar con Bigback', err);
    }
  }

  private async confirmDelete(header: string, message: string, onConfirm: () => Promise<void>) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: onConfirm },
      ],
    });
    await alert.present();
  }

  async removeAllergy(id: string, name?: string) {
    await this.confirmDelete(
      'Eliminar alergia',
      name ? `¿Seguro que deseas eliminar "${name}" de tus alergias?` : '¿Seguro que deseas eliminar esta alergia?',
      async () => {
        this.record.update((r) => ({ ...r, allergies: r.allergies.filter((a) => a.id !== id) }));
        await this.sync();
      },
    );
  }

  async removeMedication(id: string, name?: string) {
    await this.confirmDelete(
      'Eliminar medicamento',
      name
        ? `¿Seguro que deseas eliminar "${name}" de tus medicamentos?`
        : '¿Seguro que deseas eliminar este medicamento?',
      async () => {
        this.record.update((r) => ({
          ...r,
          currentMedications: r.currentMedications.filter((m) => m.id !== id),
        }));
        await this.sync();
      },
    );
  }

  async removeDiagnosis(id: string, name?: string) {
    await this.confirmDelete(
      'Eliminar diagnóstico',
      name
        ? `¿Seguro que deseas eliminar "${name}" de tus diagnósticos?`
        : '¿Seguro que deseas eliminar este diagnóstico?',
      async () => {
        this.record.update((r) => ({ ...r, diagnoses: r.diagnoses.filter((d) => d.id !== id) }));
        await this.sync();
      },
    );
  }

  async removeContact(id: string, name?: string) {
    await this.confirmDelete(
      'Eliminar contacto',
      name
        ? `¿Seguro que deseas eliminar a "${name}" de tus contactos de emergencia?`
        : '¿Seguro que deseas eliminar este contacto de emergencia?',
      async () => {
        this.record.update((r) => ({
          ...r,
          emergencyContacts: r.emergencyContacts.filter((c) => c.id !== id),
        }));
        await this.sync();
      },
    );
  }

  async saveNewAllergy() {
    const name = this.newAllergyName.trim();
    if (!name) return this.formError.set('Escribe el nombre de la alergia.');
    if (this.record().allergies.some((a) => a.name.trim().toLowerCase() === name.toLowerCase())) {
      return this.formError.set('Esa alergia ya está registrada.');
    }

    const item: Allergy = {
      id: `al-${Date.now()}`,
      name,
      severity: this.newAllergySeverity,
      reaction: this.newAllergyReaction.trim() || undefined,
      notes: this.newAllergyNotes.trim() || undefined,
    };
    this.record.update((r) => ({ ...r, allergies: [...r.allergies, item] }));
    this.closeFormModal();
    await this.sync();
  }

  async saveNewMedication() {
    const name = this.newMedicationName.trim();
    if (!name) return this.formError.set('Escribe el nombre del medicamento.');
    if (this.record().currentMedications.some((m) => m.name.trim().toLowerCase() === name.toLowerCase())) {
      return this.formError.set('Ese medicamento ya está registrado.');
    }

    const item: CurrentMedication = {
      id: `med-${Date.now()}`,
      name,
      dosage: this.newMedicationDosage.trim() || 'Sin especificar',
      frequency: this.newMedicationFrequency.trim() || 'Sin especificar',
      notes: this.newMedicationNotes.trim() || undefined,
    };
    this.record.update((r) => ({ ...r, currentMedications: [...r.currentMedications, item] }));
    this.closeFormModal();
    await this.sync();
  }

  async saveNewDiagnosis() {
    const name = this.newDiagnosisName.trim();
    if (!name) return this.formError.set('Escribe el nombre del diagnóstico.');
    if (this.record().diagnoses.some((d) => d.name.trim().toLowerCase() === name.toLowerCase())) {
      return this.formError.set('Ese diagnóstico ya está registrado.');
    }

    const item: Diagnosis = {
      id: `dx-${Date.now()}`,
      name,
      status: this.newDiagnosisStatus,
      diagnosedAt: this.newDiagnosisDate || undefined,
      notes: this.newDiagnosisNotes.trim() || undefined,
    };
    this.record.update((r) => ({ ...r, diagnoses: [...r.diagnoses, item] }));
    this.closeFormModal();
    await this.sync();
  }

  async saveNewContact() {
    const name = this.newContactName.trim();
    const phone = this.newContactPhone.trim();
    if (!name) return this.formError.set('Escribe el nombre del contacto.');
    if (!phone) return this.formError.set('Escribe un teléfono de contacto.');
    if (!this.newContactPhoneValid) {
      return this.formError.set('Ingresa un teléfono válido para el país seleccionado.');
    }

    const item: EmergencyContactEntry = {
      id: `ec-${Date.now()}`,
      name,
      relationship: this.newContactRelationship.trim() || 'Sin especificar',
      phone,
    };
    this.record.update((r) => ({ ...r, emergencyContacts: [...r.emergencyContacts, item] }));
    this.closeFormModal();
    await this.sync();
  }
}
