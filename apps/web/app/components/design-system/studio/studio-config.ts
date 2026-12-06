import type {
  CrystalButtonShape,
  CrystalButtonVariant,
} from '~/components/ui/CrystalButton.vue';
import type { DividerStyle } from '~/components/ui/Divider.vue';
import type { GlassCardVariant } from '~/components/ui/GlassCard.vue';
import type { InputFieldStyle } from '~/components/ui/InputField.vue';
import type { ModalSurfaceStyle } from '~/components/ui/ModalSurface.vue';
import type { NavbarFrameStyle } from '~/components/ui/NavbarFrame.vue';
import type { SectionHeaderStyle } from '~/components/ui/SectionHeader.vue';
import type { SkillChipStyle } from '~/components/ui/SkillChip.vue';
import type { StatMetricStyle } from '~/components/ui/StatMetric.vue';
import type { StatusBadgeStyle } from '~/components/ui/StatusBadge.vue';
import type { TabsStyle } from '~/components/ui/Tabs.vue';
import type { TimelineItemStyle } from '~/components/ui/TimelineItem.vue';

export type StudioSlotId =
  | 'navbar'
  | 'hero'
  | 'badge'
  | 'buttons'
  | 'metrics'
  | 'divider'
  | 'sectionHeader'
  | 'tabs'
  | 'card'
  | 'skillChip'
  | 'timeline'
  | 'input'
  | 'modal'
  | 'motion';

export type HeroLayoutStyle = 'split-3d' | 'centered-crystal' | 'hud-frame';
export type ViewportSize = 'desktop' | 'tablet' | 'mobile';
export type MotionPreset = 'crystal-float' | 'hud-snap' | 'cosmic-drift' | 'off';
export type ThreeSceneVariant = 'nebula-pedestal' | 'crystal-orb';

export interface StudioState {
  navbar: NavbarFrameStyle;
  hero: HeroLayoutStyle;
  threeScene: ThreeSceneVariant;
  show3dOrb: boolean;
  badge: StatusBadgeStyle;
  badgePulse: boolean;
  primaryButton: Exclude<CrystalButtonVariant, 'primary'>;
  secondaryButton: Exclude<CrystalButtonVariant, 'primary'>;
  buttonShape: CrystalButtonShape;
  buttonMagnetic: boolean;
  metrics: StatMetricStyle;
  divider: DividerStyle;
  sectionHeader: SectionHeaderStyle;
  tabs: TabsStyle;
  card: Exclude<GlassCardVariant, 'soft' | 'subtle'>;
  cardInteractive: boolean;
  cardTilt: boolean;
  skillChip: SkillChipStyle;
  timeline: TimelineItemStyle;
  input: InputFieldStyle;
  modal: ModalSurfaceStyle;
  motion: MotionPreset;
  showOutlines: boolean;
  viewport: ViewportSize;
}

export interface StudioSlotMeta {
  id: StudioSlotId;
  label: string;
  description: string;
}

export interface StyleOption<T extends string = string> {
  value: T;
  label: string;
  hint: string;
}

export const STUDIO_SLOTS: StudioSlotMeta[] = [
  { id: 'navbar', label: 'Navbar', description: 'Top navigation bar framing & dock geometry' },
  { id: 'hero', label: 'Hero Layout', description: 'Focal composition & optional Three.js 3D orb' },
  { id: 'badge', label: 'Status Badge', description: 'Live status tag & glowing dot indicator' },
  { id: 'buttons', label: 'Buttons', description: 'Primary/Secondary styles, corner shapes, spotlight & magnetic pull' },
  { id: 'metrics', label: 'Metrics', description: 'KPI / highlight strip presentation' },
  { id: 'divider', label: 'Divider', description: 'Section separator hairline or beam' },
  { id: 'sectionHeader', label: 'Section Header', description: 'Eyebrow, display heading & subtitle treatment' },
  { id: 'tabs', label: 'Tabs', description: 'Filter & view switcher navigation tabs' },
  { id: 'card', label: 'Card Surface', description: 'Glass, HUD, prism, chamfer & elevated slabs' },
  { id: 'skillChip', label: 'Tag / Chips', description: 'Skill pills, HUD tags & progress meter bars' },
  { id: 'timeline', label: 'Timeline', description: 'Chronological step & rail formatting' },
  { id: 'input', label: 'Form Inputs', description: 'Text input & textarea glass styling' },
  { id: 'modal', label: 'Modal / Drawer', description: 'Dialog & slide-over overlay container' },
  { id: 'motion', label: 'GSAP Motion', description: 'Entrance choreography, ScrollTrigger reveals, ambient drift & 3D tilt' },
];

export const NAVBAR_OPTIONS: Array<StyleOption<NavbarFrameStyle>> = [
  { value: 'floating-glass', label: 'Floating Glass', hint: 'Rounded-2xl frosted floating bar' },
  { value: 'hud-bar', label: 'HUD Bar', hint: 'Angular corner reticles & sharp edges' },
  { value: 'pill-dock', label: 'Pill Dock', hint: 'Centered capsule dock navigation' },
  { value: 'minimal-clean', label: 'Minimal Clean', hint: 'Translucent bar with subtle hairline' },
];

export const HERO_OPTIONS: Array<StyleOption<HeroLayoutStyle>> = [
  { value: 'split-3d', label: 'Split + 3D Stage', hint: 'Asymmetric 2-column copy & 3D crystal' },
  { value: 'centered-crystal', label: 'Centered Crystal', hint: 'Editorial centered display headline' },
  { value: 'hud-frame', label: 'HUD Command Frame', hint: 'Encased in an angular HUD glass container' },
];

export const THREE_SCENE_OPTIONS: Array<StyleOption<ThreeSceneVariant>> = [
  {
    value: 'nebula-pedestal',
    label: 'Nebula Pedestal',
    hint: 'Holographic cosmic orb + glowing emitter pad (Drag to orbit)',
  },
  {
    value: 'crystal-orb',
    label: 'Crystal Icosahedron',
    hint: 'Faceted crystal icosahedron + dual orbital HUD rings',
  },
];

export const BADGE_OPTIONS: Array<StyleOption<StatusBadgeStyle>> = [
  { value: 'crystal-pill', label: 'Crystal Pill', hint: 'Soft rounded translucent pill' },
  { value: 'hud-bracket', label: 'HUD Bracket', hint: 'Monospace [ • TEXT ] framing' },
  { value: 'glow-dot', label: 'Glow Dot', hint: 'Minimal text with luminous beacon' },
];

export const BUTTON_VARIANT_OPTIONS: Array<StyleOption<Exclude<CrystalButtonVariant, 'primary'>>> = [
  { value: 'crystal', label: 'Crystal Gradient', hint: 'Cyan-indigo gradient + cursor spotlight & shimmer sweep' },
  { value: 'glass', label: 'Frosted Glass', hint: 'Frosted icy panel + spotlight & diagonal shimmer' },
  { value: 'hud', label: 'HUD Reticle', hint: 'Mono uppercase + animated 4-corner targeting reticles' },
  { value: 'chrome', label: 'Silver Chrome', hint: 'Metallic silver-ice sheen + shimmer sweep' },
  { value: 'holo-outline', label: 'Holo Prism Outline', hint: 'Rotating conic holographic prism border ring' },
  { value: 'ghost', label: 'Ghost Minimal', hint: 'Minimal hover wash with subtle cursor spotlight' },
];

export const BUTTON_SHAPE_OPTIONS: Array<StyleOption<CrystalButtonShape>> = [
  { value: 'soft', label: 'Soft Rounded', hint: 'rounded-xl / rounded-2xl' },
  { value: 'pill', label: 'Full Pill', hint: 'rounded-full capsule' },
  { value: 'chamfer', label: 'Sci-Fi Chamfer', hint: '45° cut hardware corners' },
];

export const METRICS_OPTIONS: Array<StyleOption<StatMetricStyle>> = [
  { value: 'glass-strip', label: 'Glass Strip', hint: 'Unified crystal bar with dividers' },
  { value: 'hud-counter', label: 'HUD Counters', hint: 'Indexed SYS // 01 angular cards' },
  { value: 'floating-tile', label: 'Floating Tiles', hint: 'Elevated 3D slab tiles' },
];

export const DIVIDER_OPTIONS: Array<StyleOption<DividerStyle>> = [
  { value: 'crystal-beam', label: 'Crystal Beam', hint: 'Luminous gradient fading edges' },
  { value: 'hud-ticks', label: 'HUD Ticks', hint: 'Diamond markers & technical rule' },
  { value: 'hairline', label: 'Hairline', hint: 'Quiet 1px neutral divider' },
];

export const HEADER_OPTIONS: Array<StyleOption<SectionHeaderStyle>> = [
  { value: 'editorial', label: 'Editorial Left', hint: 'Clean display heading + mono eyebrow' },
  { value: 'crystal-display', label: 'Crystal Gradient', hint: 'Iridescent metallic gradient display' },
  { value: 'hud-split', label: 'HUD Split', hint: 'Eyebrow tag + beam rule + split subtitle' },
  { value: 'minimal-center', label: 'Minimal Center', hint: 'Centered focal alignment' },
];

export const TABS_OPTIONS: Array<StyleOption<TabsStyle>> = [
  { value: 'glass-pills', label: 'Glass Pills', hint: 'Individual frosted pill buttons' },
  { value: 'hud-underline', label: 'HUD Underline', hint: 'Mono tabs with glowing gradient bar' },
  { value: 'segmented-prism', label: 'Segmented Prism', hint: 'Unified prism-bordered tab track' },
];

export const CARD_OPTIONS: Array<StyleOption<Exclude<GlassCardVariant, 'soft' | 'subtle'>>> = [
  { value: 'crystal', label: 'Crystal Soft', hint: 'Multi-layer frosted rounded-3xl' },
  { value: 'hud', label: 'HUD Frame', hint: 'Corner reticles + technical edges' },
  { value: 'prism', label: 'Prism Border', hint: 'Iridescent gradient border mask' },
  { value: 'chamfer', label: 'Chamfered Cut', hint: '45° clipped futuristic corners' },
  { value: 'elevated', label: 'Elevated 3D Slab', hint: 'Stacked crystal pedestal depth' },
  { value: 'wire', label: 'Wireframe Subtle', hint: 'Light recessed translucent surface' },
];

export const SKILL_CHIP_OPTIONS: Array<StyleOption<SkillChipStyle>> = [
  { value: 'glass-pill', label: 'Glass Pill', hint: 'Compact rounded chip + tier dot' },
  { value: 'hud-tag', label: 'HUD Chamfer Tag', hint: 'Cut-corner technical tag' },
  { value: 'prism-outline', label: 'Prism Outline', hint: 'Holographic pill border' },
  { value: 'meter-bar', label: 'Meter Bar', hint: 'Mini card with proficiency bar' },
];

export const TIMELINE_OPTIONS: Array<StyleOption<TimelineItemStyle>> = [
  { value: 'orbital-line', label: 'Orbital Line', hint: 'Glowing orbital dots & gradient rail' },
  { value: 'hud-rail', label: 'HUD Rail Cards', hint: 'Diamond nodes + framed HUD cards' },
  { value: 'glass-step', label: 'Glass Step Cards', hint: 'Independent rounded crystal cards' },
];

export const INPUT_OPTIONS: Array<StyleOption<InputFieldStyle>> = [
  { value: 'crystal-glass', label: 'Crystal Glass', hint: 'Translucent rounded frosted fields' },
  { value: 'hud-underline', label: 'HUD Underline', hint: 'Minimal mono underline inputs' },
  { value: 'solid-frosted', label: 'Solid Frosted', hint: 'Higher contrast subtle fill' },
];

export const MODAL_OPTIONS: Array<StyleOption<ModalSurfaceStyle>> = [
  { value: 'crystal-modal', label: 'Crystal Modal', hint: 'Centered prism-bordered dialog' },
  { value: 'hud-dialog', label: 'HUD Dialog', hint: 'Centered angular corner-reticle modal' },
  { value: 'side-drawer', label: 'Side Drawer', hint: 'Right-docked slide-over glass panel' },
];

export const MOTION_OPTIONS: Array<StyleOption<MotionPreset>> = [
  {
    value: 'crystal-float',
    label: 'Crystal Float',
    hint: 'Smooth floating reveals, gentle stagger & soft ambient light drift',
  },
  {
    value: 'hud-snap',
    label: 'HUD Snap',
    hint: 'Crisp sci-fi snap entrances with tight sequential telemetry timing',
  },
  {
    value: 'cosmic-drift',
    label: 'Cosmic Drift',
    hint: 'Deep orbital scale-in choreography with slow floating ambiance',
  },
  {
    value: 'off',
    label: 'Static (Motion Off)',
    hint: 'Zero page choreography for distraction-free layout inspection',
  },
];

export const DEFAULT_STUDIO_STATE: StudioState = {
  navbar: 'floating-glass',
  hero: 'split-3d',
  threeScene: 'nebula-pedestal',
  show3dOrb: true,
  badge: 'crystal-pill',
  badgePulse: true,
  primaryButton: 'crystal',
  secondaryButton: 'glass',
  buttonShape: 'soft',
  buttonMagnetic: true,
  metrics: 'glass-strip',
  divider: 'crystal-beam',
  sectionHeader: 'crystal-display',
  tabs: 'glass-pills',
  card: 'crystal',
  cardInteractive: true,
  cardTilt: true,
  skillChip: 'glass-pill',
  timeline: 'orbital-line',
  input: 'crystal-glass',
  modal: 'crystal-modal',
  motion: 'crystal-float',
  showOutlines: true,
  viewport: 'desktop',
};

export interface StudioPreset {
  id: string;
  label: string;
  description: string;
  patch: Partial<StudioState>;
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'crystal-editorial',
    label: 'Crystal Editorial',
    description: 'Soft frosted glass, rounded shapes & flowing crystal gradients',
    patch: {
      navbar: 'floating-glass',
      hero: 'split-3d',
      threeScene: 'nebula-pedestal',
      badge: 'crystal-pill',
      primaryButton: 'crystal',
      secondaryButton: 'glass',
      buttonShape: 'pill',
      metrics: 'glass-strip',
      divider: 'crystal-beam',
      sectionHeader: 'crystal-display',
      tabs: 'glass-pills',
      card: 'crystal',
      skillChip: 'glass-pill',
      timeline: 'orbital-line',
      input: 'crystal-glass',
      modal: 'crystal-modal',
      motion: 'crystal-float',
    },
  },
  {
    id: 'cosmic-hud',
    label: 'Cosmic HUD',
    description: 'Sharp angular reticles, chamfered hardware cuts & mono telemetry',
    patch: {
      navbar: 'hud-bar',
      hero: 'hud-frame',
      threeScene: 'crystal-orb',
      badge: 'hud-bracket',
      primaryButton: 'hud',
      secondaryButton: 'holo-outline',
      buttonShape: 'chamfer',
      metrics: 'hud-counter',
      divider: 'hud-ticks',
      sectionHeader: 'hud-split',
      tabs: 'hud-underline',
      card: 'hud',
      skillChip: 'hud-tag',
      timeline: 'hud-rail',
      input: 'hud-underline',
      modal: 'hud-dialog',
      motion: 'hud-snap',
    },
  },
  {
    id: 'holographic-prism',
    label: 'Holographic Prism',
    description: 'Elevated 3D slabs, iridescent borders & chrome accents',
    patch: {
      navbar: 'pill-dock',
      hero: 'centered-crystal',
      threeScene: 'nebula-pedestal',
      badge: 'glow-dot',
      primaryButton: 'chrome',
      secondaryButton: 'holo-outline',
      buttonShape: 'soft',
  buttonMagnetic: true,
      metrics: 'floating-tile',
      divider: 'crystal-beam',
      sectionHeader: 'crystal-display',
      tabs: 'segmented-prism',
      card: 'prism',
      skillChip: 'meter-bar',
      timeline: 'glass-step',
      input: 'solid-frosted',
      modal: 'side-drawer',
      motion: 'cosmic-drift',
    },
  },
];
