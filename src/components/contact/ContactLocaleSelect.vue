<script setup lang="ts">
import { LOCALES, locale, selectLocale, t } from '@/i18n';

const handleSelect = (event: Event) =>
  selectLocale((event as CustomEvent<{ value: string }>).detail.value);
</script>

<template>
  <cds-select
    inline=""
    size="sm"
    :label-text="t('contact.language')"
    :value="locale"
    @cds-select-selected="handleSelect"
  >
    <cds-select-item v-for="{ code, label } in LOCALES" :key="code" :value="code">
      {{ label }}
    </cds-select-item>
  </cds-select>
</template>
