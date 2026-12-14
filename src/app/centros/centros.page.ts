// src/app/centros/centros.page.ts
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonRange,
  IonSearchbar,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertOutline,
  businessOutline,
  callOutline,
  carSportOutline,
  closeOutline,
  locationSharp,
  medicalOutline,
  medkitOutline,
  optionsOutline,
  searchOutline,
  syncOutline,
} from 'ionicons/icons';
import {
  GeoJSONSource,
  Map as MaplibreMap,
  MapLayerMouseEvent,
  Marker,
  NavigationControl,
  Popup,
} from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { Geolocation } from '@capacitor/geolocation';
import { HealthCenter, HealthCenterType } from '../core/models/health-center.model';
import { Coordenadas, distanciaHaversineKm } from '../core/utils/geo.util';

const DEFAULT_COORDS: Coordenadas = { lat: 10.4806, lng: -66.9036 };

const PAGE_SIZE = 30;
const SOURCE_ID = 'centros-salud';

const TYPE_ICON: Record<HealthCenterType, string> = {
  hospital: 'medical-outline',
  clinica: 'business-outline',
  ambulancia: 'car-sport-outline',
  centro_acopio: 'medkit-outline',
};

interface GeoCenterProps {
  OBJECTID?: number;
  Name?: string | null;
  Tipo?: string | null;
  Estatus?: string | null;
  ESTADO_1?: string | null;
  MUNICIPIO_?: string | null;
  PARROQUIA_?: string | null;
}

function mapGeoType(tipo?: string | null): HealthCenterType {
  const t = (tipo ?? '').toLowerCase();
  if (t.includes('hospital')) return 'hospital';
  if (t.includes('clínic') || t.includes('clinic') || t.includes('centro')) return 'clinica';
  if (t.includes('ambulatorio') || t.includes('emergencia') || t.includes('cruz roja') || t.includes('rescate')) {
    return 'ambulancia';
  }
  return 'centro_acopio';
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

@Component({
  selector: 'app-centros',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSearchbar,
    IonIcon,
    IonButton,
    IonSpinner,
    IonSkeletonText,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonRange,
  ],
  templateUrl: './centros.page.html',
  styleUrls: ['./centros.page.scss'],
})
export class CentrosPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('modalSearchbar') modalSearchbar?: IonSearchbar;

  private map?: MaplibreMap;
  private mapLoaded = false;
  private userMarker?: Marker;
  private nearbyMarkers: Marker[] = [];
  private activePopup?: Popup;
  private geojsonData?: FeatureCollection<Point, GeoCenterProps>;

  searchTerm = signal('');
  radiusKm = signal(10);
  isFilterOpen = signal(false);
  isSearchOpen = signal(false);
  displayLimit = signal(PAGE_SIZE);
  selectedCenterId = signal<string | null>(null);
  centers = signal<HealthCenter[]>([]);
  loadingGeojson = signal(true);

  ubicacion = signal<Coordenadas | null>(null);
  cargandoUbicacion = signal(false);

  centrosConDistancia = computed<HealthCenter[]>(() => {
    const pos = this.ubicacion();
    const lista = this.centers();
    const maxKm = this.radiusKm();
    if (!pos || !lista.length) return [];

    return lista
      .map((c) => ({
        ...c,
        distanceKm: distanciaHaversineKm(pos, { lat: c.latitude, lng: c.longitude }),
      }))
      .filter((c) => (c.distanceKm ?? Infinity) <= maxKm)
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  });

  filtered = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const all = this.centrosConDistancia();
    if (!term) return all;
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        (c.address ?? '').toLowerCase().includes(term) ||
        (c.category ?? '').toLowerCase().includes(term),
    );
  });

  visibleCenters = computed(() => this.filtered().slice(0, this.displayLimit()));
  hasMore = computed(() => this.filtered().length > this.displayLimit());

  featured = computed(() => {
    if (!this.ubicacion()) return null;
    return this.centrosConDistancia()[0] ?? null;
  });

  constructor() {
    addIcons({
      alertOutline,
      callOutline,
      medicalOutline,
      businessOutline,
      carSportOutline,
      closeOutline,
      medkitOutline,
      locationSharp,
      optionsOutline,
      searchOutline,
      syncOutline,
    });

    effect(() => {
      const pos = this.ubicacion();
      if (pos) this.updateUserMarker(pos.lng, pos.lat);
    });

    effect(() => {
      this.renderNearbyMarkers(this.centrosConDistancia(), this.selectedCenterId());
    });
  }

  ngOnInit(): void {
    if (!this.ubicacion()) {
      void this.obtenerUbicacion();
    }
    void this.loadGeojson();
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.renderNearbyMarkers(this.centrosConDistancia(), this.selectedCenterId());
  }

  ionViewDidEnter(): void {
    this.map?.resize();
  }

  ngOnDestroy(): void {
    this.clearNearbyMarkers();
    this.activePopup?.remove();
    this.userMarker?.remove();
    this.map?.remove();
  }

  private async loadGeojson(): Promise<void> {
    try {
      const res = await fetch('assets/centros_salud.geojson');
      const data = (await res.json()) as FeatureCollection<Point, GeoCenterProps>;
      this.geojsonData = data;

      const parsed: HealthCenter[] = [];
      for (let i = 0; i < data.features.length; i++) {
        const f = data.features[i];
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const p = f.properties ?? {};
        const address = [p.PARROQUIA_, p.MUNICIPIO_, p.ESTADO_1].filter(Boolean).join(', ');
        parsed.push({
          id: String(p.OBJECTID ?? i),
          name: (p.Name || p.Tipo || 'Centro de salud').trim(),
          type: mapGeoType(p.Tipo),
          status: 'operativo',
          longitude: coords[0],
          latitude: coords[1],
          address: address || undefined,
          category: p.Tipo || p.Estatus || undefined,
        });
      }
      this.centers.set(parsed);
      this.addGeojsonToMap();
    } catch (err) {
      console.error('[BestCare][centros] no se pudo cargar centros_salud.geojson', err);
    } finally {
      this.loadingGeojson.set(false);
    }
  }

  private initMap(): void {
    const container = this.mapContainer?.nativeElement;
    if (!container) return;

    const pos = this.ubicacion() ?? { lat: 10.4806, lng: -66.9036 };
    this.map = new MaplibreMap({
      container,
      center: [pos.lng, pos.lat],
      zoom: 11,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          gmaps: {
            type: 'raster',
            tiles: ['https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}'],
            tileSize: 256,
            maxzoom: 20,
          },
        },
        layers: [{ id: 'gmaps-base', type: 'raster', source: 'gmaps' }],
      },
    });

    this.map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    this.map.on('load', () => {
      this.mapLoaded = true;
      this.addGeojsonToMap();
      const current = this.ubicacion();
      if (current) this.updateUserMarker(current.lng, current.lat);
    });
  }

  private addGeojsonToMap(): void {
    const map = this.map;
    if (!map || !this.mapLoaded || !this.geojsonData || map.getSource(SOURCE_ID)) return;

    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: this.geojsonData,
      cluster: true,
      clusterMaxZoom: 13,
      clusterRadius: 45,
    });

    map.addLayer({
      id: 'clusters',
      type: 'circle',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#2d8fff',
        'circle-radius': ['step', ['get', 'point_count'], 16, 20, 21, 100, 26],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    });

    map.addLayer({
      id: 'cluster-count',
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-size': 12,
      },
      paint: { 'text-color': '#ffffff' },
    });

    map.addLayer({
      id: 'unclustered-point',
      type: 'circle',
      source: SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': [
          'match',
          ['get', 'Tipo'],
          'Hospital',
          '#ff3b30',
          'Clinica',
          '#2d8fff',
          'Centro Clínico',
          '#2d8fff',
          'Ambulatorio',
          '#34c759',
          '#5856d6',
        ],
        'circle-radius': 7,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    });

    map.on('click', 'clusters', async (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const clusterId = feature.properties?.['cluster_id'];
      const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
      if (!source || clusterId == null) return;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom });
    });

    map.on('click', 'unclustered-point', (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const p = (feature.properties ?? {}) as GeoCenterProps;
      const [lng, lat] = feature.geometry.coordinates;
      const subtitle = [p.Tipo, p.MUNICIPIO_, p.ESTADO_1].filter(Boolean).join(' · ');
      if (p.OBJECTID != null) this.selectedCenterId.set(String(p.OBJECTID));
      this.showPopup(lng, lat, p.Name || p.Tipo || 'Centro de salud', subtitle);
    });

    for (const layer of ['clusters', 'unclustered-point']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }
  }

  private updateUserMarker(lng: number, lat: number): void {
    if (!this.map) return;
    if (!this.userMarker) {
      const el = document.createElement('div');
      el.className = 'bc-user-marker';
      this.userMarker = new Marker({ element: el }).setLngLat([lng, lat]).addTo(this.map);
      this.map.flyTo({ center: [lng, lat], zoom: 11 });
    } else {
      this.userMarker.setLngLat([lng, lat]);
    }
  }

  private clearNearbyMarkers(): void {
    for (const m of this.nearbyMarkers) m.remove();
    this.nearbyMarkers = [];
  }

  private renderNearbyMarkers(centers: HealthCenter[], selectedId: string | null): void {
    if (!this.map) return;
    this.clearNearbyMarkers();

    for (const c of centers.slice(0, 40)) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `bc-map-marker bc-map-marker--${c.type}${selectedId === c.id ? ' is-selected' : ''}`;
      el.setAttribute('aria-label', c.name);
      el.innerHTML = `<ion-icon name="${this.iconFor(c)}"></ion-icon>`;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusCenter(c);
      });
      this.nearbyMarkers.push(
        new Marker({ element: el, anchor: 'center' }).setLngLat([c.longitude, c.latitude]).addTo(this.map),
      );
    }
  }

  private showPopup(lng: number, lat: number, title: string, subtitle?: string): void {
    if (!this.map) return;
    this.activePopup?.remove();

    const wrap = document.createElement('div');
    wrap.className = 'bc-popup';
    wrap.innerHTML = `<strong>${escapeHtml(title)}</strong>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bc-popup__btn';
    btn.textContent = 'Cómo llegar';
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.openDirections(lat, lng);
    });
    wrap.appendChild(btn);

    this.activePopup = new Popup({ offset: 14, closeButton: false })
      .setLngLat([lng, lat])
      .setDOMContent(wrap)
      .addTo(this.map);
  }

  private openDirections(lat: number, lng: number): void {
    const origin = this.ubicacion();
    const url = origin
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${lat},${lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    window.open(url, '_system');
  }

  focusCenter(center: HealthCenter): void {
    this.selectedCenterId.set(center.id);
    if (!this.map) return;
    this.map.flyTo({ center: [center.longitude, center.latitude], zoom: 15 });
    const subtitle = [center.category, center.address].filter(Boolean).join(' · ');
    this.showPopup(center.longitude, center.latitude, center.name, subtitle);
  }

  private async obtenerUbicacion(): Promise<Coordenadas> {
    this.cargandoUbicacion.set(true);
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
      const coords: Coordenadas = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      this.ubicacion.set(coords);
      return coords;
    } catch (err) {
      console.warn('[BestCare][centros] GPS no disponible, usando ubicación por defecto', err);
      const fallback = this.ubicacion() ?? DEFAULT_COORDS;
      this.ubicacion.set(fallback);
      return fallback;
    } finally {
      this.cargandoUbicacion.set(false);
    }
  }

  actualizarUbicacion(): void {
    if (this.cargandoUbicacion()) return;
    void this.obtenerUbicacion().then((pos) => {
      this.map?.flyTo({ center: [pos.lng, pos.lat], zoom: 12 });
    });
  }

  onRadiusChange(ev: CustomEvent): void {
    const val = Number(ev.detail?.value);
    if (Number.isFinite(val)) {
      this.displayLimit.set(PAGE_SIZE);
      this.radiusKm.set(val);
    }
  }

  openFilterModal(): void {
    this.isFilterOpen.set(true);
  }

  closeFilterModal(): void {
    this.isFilterOpen.set(false);
  }

  openSearchModal(): void {
    this.isSearchOpen.set(true);
  }

  closeSearchModal(): void {
    this.isSearchOpen.set(false);
  }

  focusModalSearch(): void {
    void this.modalSearchbar?.setFocus();
  }

  selectSearchResult(center: HealthCenter): void {
    this.focusCenter(center);
    this.closeSearchModal();
  }

  iconFor(center: HealthCenter): string {
    return TYPE_ICON[center.type];
  }

  onSearch(ev: any): void {
    this.displayLimit.set(PAGE_SIZE);
    this.searchTerm.set(ev.detail.value ?? '');
  }

  loadMore(ev: InfiniteScrollCustomEvent): void {
    this.displayLimit.update((n) => n + PAGE_SIZE);
    void ev.target.complete();
  }

  trackById(_index: number, item: HealthCenter): string {
    return item.id;
  }

  callEmergency(): void {
    window.open('tel:911', '_system');
  }
}
