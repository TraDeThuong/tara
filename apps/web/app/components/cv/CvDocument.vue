<script setup lang="ts">
import type { CvContent, CvTemplateId } from '@tara/contracts';
import { safeHttpUrl } from '~/utils/cv-editor';

/**
 * Pure Tailwind, monochrome, single-column ATS CV renderer shared by the CV Studio
 * live preview and the portal-free print view (`layouts/print.vue`). Uses explicit
 * neutral colors so admin color mode never leaks into the printed document.
 */
const props = defineProps<{
  content: CvContent;
  template: CvTemplateId;
}>();

const isModern = computed(() => props.template === 'modern-clean');

const experiences = computed(() => props.content.experiences.filter((item) => item.included));
const projects = computed(() => props.content.projects.filter((item) => item.included));
const education = computed(() => props.content.education.filter((item) => item.included));
const certifications = computed(() =>
  props.content.certifications.filter((item) => item.included),
);
const skillGroups = computed(() =>
  props.content.skills.filter((group) => group.items.length > 0),
);

function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

const sectionHeadingClass = computed(() =>
  isModern.value
    ? 'mb-2 border-l-[3px] border-neutral-800 pl-2 text-[10.5pt] font-bold uppercase tracking-[0.12em] text-neutral-900'
    : 'mb-2 border-b border-neutral-400 pb-0.5 text-[10.5pt] font-bold uppercase tracking-[0.08em] text-neutral-900',
);
</script>

<template>
  <article
    class="cv-document mx-auto w-full max-w-[210mm] bg-white text-[10pt] leading-[1.45] text-neutral-900"
    :class="isModern ? 'cv-font-modern' : 'cv-font-classic'"
  >
    <!-- Header -->
    <header :class="isModern ? 'mb-4 text-left' : 'mb-4 text-center'">
      <h1
        class="font-bold text-neutral-900"
        :class="isModern ? 'text-[22pt] leading-tight tracking-tight' : 'text-[19pt] leading-tight'"
      >
        {{ content.header.fullName }}
      </h1>
      <p
        class="mt-0.5"
        :class="isModern ? 'text-[11.5pt] font-medium text-neutral-600' : 'text-[11pt] text-neutral-800'"
      >
        {{ content.header.headline }}
      </p>
      <p
        class="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[9pt] text-neutral-700"
        :class="isModern ? 'justify-start' : 'justify-center'"
      >
        <span v-if="content.header.email">{{ content.header.email }}</span>
        <span v-if="content.header.location">
          <span v-if="content.header.email" aria-hidden="true">· </span>{{ content.header.location }}
        </span>
        <span v-for="(link, index) in content.header.links" :key="`${link.label}-${index}`">
          <span v-if="content.header.email || content.header.location || index > 0" aria-hidden="true">· </span>
          <a
            v-if="safeHttpUrl(link.url)"
            :href="safeHttpUrl(link.url)"
            class="text-neutral-900 underline decoration-neutral-400"
          >
            {{ link.label }}: {{ displayUrl(link.url) }}
          </a>
          <span v-else class="text-neutral-900">
            {{ link.label }}: {{ displayUrl(link.url) }}
          </span>
        </span>
      </p>
    </header>

    <!-- Summary -->
    <section v-if="content.summary.trim()" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Summary</h2>
      <p class="whitespace-pre-line text-neutral-800">{{ content.summary }}</p>
    </section>

    <!-- Skills -->
    <section v-if="skillGroups.length > 0" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Skills</h2>
      <ul class="space-y-0.5">
        <li v-for="(group, index) in skillGroups" :key="`${index}-${group.category}`" class="text-neutral-800">
          <span class="font-semibold text-neutral-900">{{ group.category }}:</span>
          {{ group.items.map((item) => item.name).join(', ') }}
        </li>
      </ul>
    </section>

    <!-- Experience -->
    <section v-if="experiences.length > 0" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Experience</h2>
      <div class="space-y-2.5">
        <div v-for="exp in experiences" :key="exp.sourceId" class="cv-entry">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 class="font-bold text-neutral-900">
              {{ exp.role }}<span class="font-normal text-neutral-700"> — {{ exp.company }}</span>
            </h3>
            <span class="text-[9pt] text-neutral-600">
              {{ exp.period }}<template v-if="exp.location"> · {{ exp.location }}</template>
            </span>
          </div>
          <ul v-if="exp.tailoredBullets.length > 0" class="mt-1 list-disc space-y-0.5 pl-[1.1em] text-neutral-800">
            <li v-for="(bullet, index) in exp.tailoredBullets" :key="index">{{ bullet }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Projects -->
    <section v-if="projects.length > 0" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Projects</h2>
      <div class="space-y-2.5">
        <div v-for="project in projects" :key="project.sourceId" class="cv-entry">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 class="font-bold text-neutral-900">
              {{ project.title }}<span v-if="project.role" class="font-normal text-neutral-700"> — {{ project.role }}</span>
            </h3>
            <a
              v-if="safeHttpUrl(project.url)"
              :href="safeHttpUrl(project.url)"
              class="text-[9pt] text-neutral-700 underline decoration-neutral-400"
            >
              {{ displayUrl(project.url!) }}
            </a>
            <span v-else-if="project.url" class="text-[9pt] text-neutral-700">
              {{ displayUrl(project.url) }}
            </span>
          </div>
          <p v-if="project.techStack.length > 0" class="text-[9pt] italic text-neutral-600">
            {{ project.techStack.join(', ') }}
          </p>
          <ul v-if="project.tailoredBullets.length > 0" class="mt-1 list-disc space-y-0.5 pl-[1.1em] text-neutral-800">
            <li v-for="(bullet, index) in project.tailoredBullets" :key="index">{{ bullet }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Education -->
    <section v-if="education.length > 0" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Education</h2>
      <div class="space-y-2">
        <div v-for="edu in education" :key="edu.sourceId" class="cv-entry">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 class="font-bold text-neutral-900">
              {{ edu.degree }}<template v-if="edu.fieldOfStudy">, {{ edu.fieldOfStudy }}</template>
              <span class="font-normal text-neutral-700"> — {{ edu.institution }}</span>
            </h3>
            <span class="text-[9pt] text-neutral-600">{{ edu.period }}</span>
          </div>
          <ul v-if="edu.highlights.length > 0" class="mt-1 list-disc space-y-0.5 pl-[1.1em] text-neutral-800">
            <li v-for="(highlight, index) in edu.highlights" :key="index">{{ highlight }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Certifications -->
    <section v-if="certifications.length > 0" class="cv-section mb-3.5">
      <h2 :class="sectionHeadingClass">Certifications</h2>
      <ul class="space-y-0.5 text-neutral-800">
        <li v-for="cert in certifications" :key="cert.sourceId">
          <span class="font-semibold text-neutral-900">{{ cert.name }}</span>
          — {{ cert.issuer }} <span class="text-neutral-600">({{ cert.date }})</span>
        </li>
      </ul>
    </section>

    <!-- Languages -->
    <section v-if="content.languages.length > 0" class="cv-section">
      <h2 :class="sectionHeadingClass">Languages</h2>
      <p class="text-neutral-800">
        <template v-for="(lang, index) in content.languages" :key="`${lang.name}-${index}`">
          <span v-if="index > 0"> · </span>
          <span class="font-semibold text-neutral-900">{{ lang.name }}</span>
          <template v-if="lang.level"> ({{ lang.level }})</template>
        </template>
      </p>
    </section>
  </article>
</template>
