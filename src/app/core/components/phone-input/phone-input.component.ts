// src/app/core/components/phone-input/phone-input.component.ts
import { Component, EventEmitter, Input, Output, computed, forwardRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  IonIcon,
  IonInput,
  IonItem,
  IonModal,
  IonSearchbar,
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { callOutline, chevronDownOutline, closeOutline, checkmarkOutline } from 'ionicons/icons';
import { CountryCode, countryCodes, defaultCountry } from '../../../../assets/country-codes';

interface PhoneFormat {
  groups: number[];
  placeholder: string;
  min: number;
  max: number;
}

const DEFAULT_FORMAT: PhoneFormat = { groups: [3, 3, 4], placeholder: '123 456 7890', min: 7, max: 12 };

const PHONE_FORMATS: Record<string, PhoneFormat> = {
  US: { groups: [3, 3, 4], placeholder: '555 123 4567', min: 10, max: 10 },
  CA: { groups: [3, 3, 4], placeholder: '555 123 4567', min: 10, max: 10 },
  VE: { groups: [3, 3, 4], placeholder: '412 123 4567', min: 10, max: 10 },
  MX: { groups: [2, 4, 4], placeholder: '55 1234 5678', min: 10, max: 10 },
  CO: { groups: [3, 3, 4], placeholder: '300 123 4567', min: 10, max: 10 },
  AR: { groups: [2, 4, 4], placeholder: '11 2345 6789', min: 10, max: 10 },
  BR: { groups: [2, 5, 4], placeholder: '11 91234 5678', min: 10, max: 11 },
  CL: { groups: [1, 4, 4], placeholder: '9 1234 5678', min: 9, max: 9 },
  PE: { groups: [3, 3, 3], placeholder: '912 345 678', min: 9, max: 9 },
  ES: { groups: [3, 3, 3], placeholder: '612 345 678', min: 9, max: 9 },
  GB: { groups: [4, 6], placeholder: '7911 123456', min: 10, max: 10 },
  FR: { groups: [1, 2, 2, 2, 2], placeholder: '6 12 34 56 78', min: 9, max: 9 },
  DE: { groups: [3, 7], placeholder: '151 2345678', min: 10, max: 11 },
  IT: { groups: [3, 3, 4], placeholder: '312 345 6789', min: 9, max: 10 },
  CN: { groups: [3, 4, 4], placeholder: '138 1234 5678', min: 11, max: 11 },
  JP: { groups: [2, 4, 4], placeholder: '90 1234 5678', min: 10, max: 10 },
  AU: { groups: [3, 3, 3], placeholder: '412 345 678', min: 9, max: 9 },
  IN: { groups: [5, 5], placeholder: '98765 43210', min: 10, max: 10 },
  RU: { groups: [3, 3, 2, 2], placeholder: '912 345 67 89', min: 10, max: 10 },
  KR: { groups: [2, 4, 4], placeholder: '10 1234 5678', min: 9, max: 10 },
  TR: { groups: [3, 3, 4], placeholder: '532 123 4567', min: 10, max: 10 },
};

const SORTED_BY_DIAL = [...countryCodes].sort((a, b) => b.dialCode.length - a.dialCode.length);

@Component({
  selector: 'app-phone-input',
  standalone: true,
  imports: [
    CommonModule,
    IonItem,
    IonIcon,
    IonInput,
    IonModal,
    IonSearchbar,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
  ],
  templateUrl: './phone-input.component.html',
  styleUrls: ['./phone-input.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PhoneInputComponent),
      multi: true,
    },
  ],
})
export class PhoneInputComponent implements ControlValueAccessor {
  @Input() label = 'Teléfono';
  @Input() icon = '';
  @Input() disabled = false;

  @Output() validChange = new EventEmitter<boolean>();

  selectedCountry = signal<CountryCode>(defaultCountry);
  rawDigits = signal('');
  isCountryModalOpen = signal(false);
  countrySearch = signal('');

  filteredCountries = computed(() => {
    const q = this.countrySearch().trim().toLowerCase();
    if (!q) return countryCodes;
    return countryCodes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.code.toLowerCase().includes(q),
    );
  });

  format = computed(() => PHONE_FORMATS[this.selectedCountry().code] ?? DEFAULT_FORMAT);
  formattedNumber = computed(() => this.applyFormat(this.rawDigits(), this.format().groups));
  isValid = computed(() => {
    const len = this.rawDigits().length;
    if (len === 0) return true;
    const { min, max } = this.format();
    return len >= min && len <= max;
  });

  private onChange: (val: string) => void = () => { };
  onTouched: () => void = () => { };

  constructor() {
    addIcons({ callOutline, chevronDownOutline, closeOutline, checkmarkOutline });
  }

  writeValue(val: string | null | undefined): void {
    const raw = String(val ?? '').trim();
    if (!raw) {
      this.rawDigits.set('');
      return;
    }

    if (raw.startsWith('+')) {
      const matched = SORTED_BY_DIAL.find((c) => raw.startsWith(c.dialCode));
      if (matched) {
        this.selectedCountry.set(matched);
        const rest = raw.slice(matched.dialCode.length).replace(/\D/g, '');
        this.rawDigits.set(this.normalizeDigits(rest, matched.code));
        queueMicrotask(() => this.validChange.emit(this.isValid()));
        return;
      }
    }

    const digits = raw.replace(/\D/g, '');
    const normalized = this.normalizeDigits(digits, this.selectedCountry().code);
    this.rawDigits.set(normalized);
    if (normalized) {
      queueMicrotask(() => this.emitValue());
    }
  }

  registerOnChange(fn: (val: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  openCountryModal(): void {
    if (this.disabled) return;
    this.countrySearch.set('');
    this.isCountryModalOpen.set(true);
  }

  closeCountryModal(): void {
    this.isCountryModalOpen.set(false);
  }

  onCountrySearch(ev: CustomEvent): void {
    this.countrySearch.set(String(ev.detail?.value ?? ''));
  }

  selectCountry(country: CountryCode): void {
    this.selectedCountry.set(country);
    const trimmed = this.normalizeDigits(this.rawDigits(), country.code);
    this.rawDigits.set(trimmed);
    this.emitValue();
    this.closeCountryModal();
  }

  onNumberInput(ev: CustomEvent): void {
    const input = ev.target as HTMLIonInputElement;
    const raw = String(ev.detail?.value ?? '').replace(/\D/g, '');
    const normalized = this.normalizeDigits(raw, this.selectedCountry().code);
    this.rawDigits.set(normalized);

    const formatted = this.applyFormat(normalized, this.format().groups);
    if (input && input.value !== formatted) {
      input.value = formatted;
    }
    this.emitValue();
  }

  private normalizeDigits(digits: string, countryCode: string): string {
    const max = (PHONE_FORMATS[countryCode] ?? DEFAULT_FORMAT).max;
    // En Venezuela es común escribir 0412...; se quita el 0 inicial al pasar a +58.
    const clean = countryCode === 'VE' && digits.startsWith('0') ? digits.slice(1) : digits;
    return clean.slice(0, max);
  }

  private applyFormat(digits: string, groups: number[]): string {
    if (!digits) return '';
    const parts: string[] = [];
    let idx = 0;
    for (const size of groups) {
      if (idx >= digits.length) break;
      parts.push(digits.slice(idx, idx + size));
      idx += size;
    }
    if (idx < digits.length) parts.push(digits.slice(idx));
    return parts.join(' ');
  }

  private emitValue(): void {
    const digits = this.rawDigits();
    const full = digits ? `${this.selectedCountry().dialCode}${digits}` : '';
    this.onChange(full);
    this.validChange.emit(this.isValid());
  }
}
