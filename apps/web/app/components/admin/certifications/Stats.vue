<script setup lang="ts">
import type { CertificationDto } from '@tara/contracts';
import type { StatMetricItem } from '~/components/ui/StatMetric.vue';

// Credential metrics across every certification record (draft included).
const props = defineProps<{
  certifications: CertificationDto[];
}>();

const statsItems = computed<StatMetricItem[]>(() => {
  const list = props.certifications;
  const now = Date.now();

  const published = list.filter((c) => c.status === 'PUBLISHED').length;
  const expired = list.filter(
    (c) => Boolean(c.expiryDate) && Date.parse(c.expiryDate as string) < now,
  ).length;
  const active = list.length - expired;

  const withPhoto = list.filter((c) => Boolean(c.image?.publicUrl)).length;
  const withUrl = list.filter((c) => Boolean(c.credentialUrl)).length;
  const withProof = list.filter((c) => Boolean(c.image?.publicUrl || c.credentialUrl)).length;

  // Group issuing bodies case-insensitively while preserving first display spelling.
  const issuerUsage = new Map<string, { name: string; count: number }>();
  for (const cert of list) {
    const name = cert.issuer.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = issuerUsage.get(key);
    if (entry) entry.count++;
    else issuerUsage.set(key, { name, count: 1 });
  }
  const topIssuer = [...issuerUsage.values()].sort((a, b) => b.count - a.count)[0];

  return [
    {
      value: `${list.length}`,
      label: 'Total Credentials',
      meta: `${published} PUBLISHED`,
    },
    {
      value: `${active}`,
      label: 'Active & Valid',
      meta: `${expired} EXPIRED`,
    },
    {
      value: `${withProof}`,
      label: 'Verified Proof',
      meta: `${withPhoto} PHOTO · ${withUrl} URL`,
    },
    {
      value: `${issuerUsage.size}`,
      label: 'Issuing Bodies',
      meta: topIssuer ? `TOP: ${topIssuer.name.toUpperCase()}` : 'NO DATA',
    },
  ];
});
</script>

<template>
  <UiStatMetric v-if="certifications.length > 0" :items="statsItems" style-variant="hud-counter" />
</template>
