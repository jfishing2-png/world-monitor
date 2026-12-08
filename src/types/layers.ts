export type LayerId =
  | 'countries'
  | 'capitals'
  | 'majorCities'
  | 'rivers'
  | 'mountainRanges'
  | 'peaks'
  | 'elevationRelief'
  | 'chokepoints'
  | 'militaryAir'
  | 'graticule';

export type LayerVisibility = Record<LayerId, boolean>;

export type LayerGroup = 'political' | 'physical' | 'strategic' | 'reference';

export interface LayerDefinition {
  id: LayerId;
  label: string;
  description: string;
  group: LayerGroup;
  swatchColor: string;
  swatchShape:
    | 'polygon'
    | 'star'
    | 'dot'
    | 'line'
    | 'range'
    | 'triangle'
    | 'relief'
    | 'diamond'
    | 'aircraft'
    | 'grid';
}

export const LAYER_DEFINITIONS: LayerDefinition[] = [
  {
    id: 'countries',
    label: 'Countries',
    description: 'Sovereign borders & hover highlights',
    group: 'political',
    swatchColor: '#5c85a6',
    swatchShape: 'polygon',
  },
  {
    id: 'capitals',
    label: 'Capitals',
    description: 'National capitals (star markers)',
    group: 'political',
    swatchColor: '#f5c542',
    swatchShape: 'star',
  },
  {
    id: 'majorCities',
    label: 'Major Cities',
    description: 'Urban centers ≥ 1M population',
    group: 'political',
    swatchColor: '#7dd3fc',
    swatchShape: 'dot',
  },
  {
    id: 'militaryAir',
    label: 'Military Air',
    description: 'Live military ADS-B (C2/ISR, tankers, air)',
    group: 'strategic',
    swatchColor: '#a855f7',
    swatchShape: 'aircraft',
  },
  {
    id: 'chokepoints',
    label: 'Chokepoints',
    description: 'Strategic straits, canals & naval gaps',
    group: 'strategic',
    swatchColor: '#f43f5e',
    swatchShape: 'diamond',
  },
  {
    id: 'rivers',
    label: 'Rivers',
    description: 'Natural Earth 10m river centerlines',
    group: 'physical',
    swatchColor: '#38bdf8',
    swatchShape: 'line',
  },
  {
    id: 'mountainRanges',
    label: 'Mountain Ranges',
    description: 'Major continental ranges & cordilleras',
    group: 'physical',
    swatchColor: '#c4955c',
    swatchShape: 'range',
  },
  {
    id: 'peaks',
    label: 'Peaks',
    description: '55 major peaks by prominence & elevation',
    group: 'physical',
    swatchColor: '#fb923c',
    swatchShape: 'triangle',
  },
  {
    id: 'elevationRelief',
    label: 'Elevation Relief',
    description: 'Hypsometric shaded-relief surface',
    group: 'physical',
    swatchColor: '#7fa37c',
    swatchShape: 'relief',
  },
  {
    id: 'graticule',
    label: 'Graticule',
    description: '10° latitude / longitude grid',
    group: 'reference',
    swatchColor: '#94a3b8',
    swatchShape: 'grid',
  },
];

export const DEFAULT_LAYERS: LayerVisibility = {
  countries: true,
  capitals: true,
  majorCities: true,
  rivers: false,
  mountainRanges: false,
  peaks: false,
  elevationRelief: false,
  chokepoints: true,
  militaryAir: true,
  graticule: true,
};
