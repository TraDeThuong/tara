<script setup lang="ts">
import type { HudRole, HudSlotContent, SkillCategoryGroup } from '~/components/public/skills/types';
import { useSkillsHudScene, type HudLayout } from '~/composables/useSkillsHudScene';

const props = defineProps<{
  categories: SkillCategoryGroup[];
}>();

/** Slot indices occupying [left, center, right]. The three DOM screens are recycled, never re-created. */
type SlotOrder = [number, number, number];

const SLOT_IDS = [0, 1, 2] as const;

function rolesFor(order: SlotOrder, count: number): HudRole[] {
  const roles: HudRole[] = ['hidden', 'hidden', 'hidden'];
  roles[order[1]] = 'center';
  if (count >= 2) roles[order[2]] = 'right';
  if (count >= 3) roles[order[0]] = 'left';
  return roles;
}

function contentFor(role: HudRole, active: number, list: SkillCategoryGroup[]): HudSlotContent | null {
  const total = list.length;
  if (total === 0 || role === 'hidden') return null;
  const offset = role === 'left' ? -1 : role === 'right' ? 1 : 0;
  const index = (active + offset + total) % total;
  const group = list[index];
  return group ? { group, index, total } : null;
}

function shiftFor(count: number) {
  return count === 2 ? -60 : 0;
}

/** Logical selection; drives the console highlight immediately. */
const activeIndex = ref(0);
/** The list the screens currently display (lags behind props during a refresh). */
let displayedList = props.categories;
let order: SlotOrder = [0, 1, 2];

const slotRoles = shallowRef<HudRole[]>(rolesFor(order, displayedList.length));
const slotContents = shallowRef<Array<HudSlotContent | null>>(
  slotRoles.value.map((role) => contentFor(role, activeIndex.value, displayedList)),
);

const stageEl = ref<HTMLElement | null>(null);
const slotEls = [ref<HTMLElement | null>(null), ref<HTMLElement | null>(null), ref<HTMLElement | null>(null)];
const consoleEl = ref<HTMLElement | null>(null);

function currentLayout(): HudLayout {
  return { roles: slotRoles.value, shift: shiftFor(displayedList.length) };
}

const hud = useSkillsHudScene({
  stageEl,
  slotEls,
  consoleEl,
  initialLayout: currentLayout,
});

/* One transition at a time; a request made mid-animation replaces any queued one and rushes the current. */
let isBusy = false;
let pendingTask: (() => void) | null = null;

function schedule(task: () => void) {
  if (isBusy) {
    pendingTask = task;
    hud.rush();
    return;
  }
  isBusy = true;
  task();
}

function finishTransition() {
  isBusy = false;
  const next = pendingTask;
  pendingTask = null;
  if (next) {
    isBusy = true;
    next();
  }
}

function rotateBy(step: 1 | -1) {
  const list = displayedList;
  const total = list.length;
  if (total <= 1) {
    finishTransition();
    return;
  }

  const [left, center, right] = order;
  let nextOrder: SlotOrder;
  let thetaDir: 1 | -1;
  if (total === 2) {
    nextOrder = [left, right, center];
    thetaDir = -1;
  } else if (step === 1) {
    nextOrder = [center, right, left];
    thetaDir = -1;
  } else {
    nextOrder = [right, left, center];
    thetaDir = 1;
  }

  const fromRoles = slotRoles.value;
  const toRoles = rolesFor(nextOrder, total);
  const nextActive = (activeIndex.value + step + total) % total;
  activeIndex.value = nextActive;

  hud.rotate(
    fromRoles,
    toRoles,
    thetaDir,
    shiftFor(total),
    (slot) => {
      const next = [...slotContents.value];
      next[slot] = contentFor(toRoles[slot] ?? 'hidden', nextActive, list);
      slotContents.value = next;
    },
    () => {
      order = nextOrder;
      slotRoles.value = toRoles;
      finishTransition();
    },
  );
}

function refreshTo(list: SkillCategoryGroup[], index: number) {
  const roles = rolesFor(order, list.length);
  activeIndex.value = index;

  hud.refresh(
    { roles, shift: shiftFor(list.length) },
    order[1],
    () => {
      displayedList = list;
      slotRoles.value = roles;
      slotContents.value = roles.map((role) => contentFor(role, index, list));
    },
    finishTransition,
  );
}

function goPrev() {
  schedule(() => rotateBy(-1));
}

function goNext() {
  schedule(() => rotateBy(1));
}

/** Console selection: swap the centered content in place instead of rotating the ring. */
function jumpTo(index: number) {
  if (index === activeIndex.value && !isBusy) return;
  schedule(() => {
    if (index === activeIndex.value && displayedList === props.categories) {
      finishTransition();
      return;
    }
    refreshTo(props.categories, index);
  });
}

function handleSlotSelect(slot: number) {
  const role = slotRoles.value[slot];
  if (role === 'left') goPrev();
  else if (role === 'right') goNext();
}

/* Tier filter changes the category list: keep the focused category if it survives, refresh in place. */
watch(
  () => props.categories,
  (list) => {
    if (list.length === 0) return;
    schedule(() => {
      const focusedName = slotContents.value[order[1]]?.group.category;
      const index = Math.max(0, list.findIndex((group) => group.category === focusedName));
      refreshTo(list, index);
    });
  },
);

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goPrev();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    goNext();
  }
}
</script>

<template>
  <div
    class="relative w-full select-none outline-none"
    tabindex="0"
    aria-roledescription="carousel"
    aria-label="Technical skills 3D HUD display"
    @keydown="handleKeydown"
  >
    <!-- 3D Viewport Stage (sized to fit inside 100svh with header & tier filter) -->
    <div
      ref="stageEl"
      class="relative mx-auto h-[clamp(370px,54svh,490px)] w-full overflow-hidden"
    >
      <!-- Hidden mount source elements moved into Three.js CSS3DRenderer on client -->
      <div class="pointer-events-none opacity-0" aria-hidden="true">
        <div v-for="slot in SLOT_IDS" :key="slot" :ref="(el) => (slotEls[slot]!.value = el as HTMLElement | null)">
          <PublicSkillsHudScreen
            :content="slotContents[slot] ?? null"
            :role="slotRoles[slot] ?? 'hidden'"
            @select="handleSlotSelect(slot)"
          />
        </div>

        <div ref="consoleEl">
          <PublicSkillsHudControlConsole
            :categories="categories"
            :active-index="activeIndex"
            @select="jumpTo"
          />
        </div>
      </div>

      <!-- Outer Left / Right Navigation Arrows -->
      <PublicSkillsHudNavArrows
        :visible="categories.length > 1"
        @prev="goPrev"
        @next="goNext"
      />
    </div>
  </div>
</template>
