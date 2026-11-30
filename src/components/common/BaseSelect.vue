<script setup lang="ts" generic="T extends string">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'

const props = withDefaults(
  defineProps<{
    modelValue: T
    options: { value: T; label: string }[]
    label?: string
    ariaLabel?: string
    placeholder?: string
    disabled?: boolean
  }>(),
  { label: '', ariaLabel: '', placeholder: '请选择', disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const open = ref(false)
const activeIndex = ref(-1)
const root = ref<HTMLElement | null>(null)

const selected = computed(() => props.options.find((o) => o.value === props.modelValue) ?? null)

function close(): void {
  open.value = false
  activeIndex.value = -1
}

function toggle(): void {
  if (props.disabled) return
  if (open.value) {
    close()
    return
  }
  open.value = true
  const idx = props.options.findIndex((o) => o.value === props.modelValue)
  activeIndex.value = idx >= 0 ? idx : 0
}

function select(value: T): void {
  emit('update:modelValue', value)
  close()
}

function onTriggerKeydown(e: KeyboardEvent): void {
  if (props.disabled) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) {
      toggle()
      return
    }
    const step = e.key === 'ArrowDown' ? 1 : -1
    activeIndex.value = (activeIndex.value + step + props.options.length) % props.options.length
  } else if (e.key === 'Enter' && open.value && activeIndex.value >= 0) {
    e.preventDefault()
    select(props.options[activeIndex.value].value)
  } else if (e.key === 'Escape') {
    close()
  }
}

function onDocumentClick(e: MouseEvent): void {
  if (root.value && !root.value.contains(e.target as Node)) close()
}

function onDocumentKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && open.value) close()
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div ref="root" class="base-select" :class="{ 'is-open': open, 'is-disabled': disabled }">
    <span v-if="label" class="base-select__label">{{ label }}</span>
    <button
      type="button"
      class="base-select__trigger"
      :disabled="disabled"
      :aria-expanded="open"
      :aria-label="ariaLabel || label || undefined"
      aria-haspopup="listbox"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span class="base-select__value" :class="{ 'is-placeholder': !selected }">
        {{ selected ? selected.label : placeholder }}
      </span>
      <AppIcon name="chevron-down" :size="15" class="base-select__chevron" />
    </button>
    <Transition name="select-pop">
      <ul v-if="open" class="base-select__menu" role="listbox">
        <li
          v-for="(opt, i) in options"
          :key="opt.value"
          class="base-select__option"
          :class="{ 'is-selected': opt.value === modelValue, 'is-active': i === activeIndex }"
          role="option"
          :aria-selected="opt.value === modelValue"
          @click="select(opt.value)"
          @mouseenter="activeIndex = i"
        >
          <span>{{ opt.label }}</span>
          <AppIcon v-if="opt.value === modelValue" name="check" :size="14" />
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.base-select {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}
.base-select__label {
  font-size: 13px;
  color: var(--text-secondary);
}
.base-select__trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
  padding: 10px 14px;
  font-size: 14px;
  font-family: var(--font-body);
  text-align: left;
  color: var(--text-primary);
  background: var(--bg-secondary);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    border-color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard);
}
.base-select__trigger:focus-visible,
.base-select.is-open .base-select__trigger {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 20%, transparent);
}
.base-select__value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.base-select__value.is-placeholder {
  color: var(--text-muted);
}
.base-select__chevron {
  flex-shrink: 0;
  color: var(--text-muted);
  transition: transform var(--duration-fast) var(--ease-standard);
}
.base-select.is-open .base-select__chevron {
  transform: rotate(180deg);
}
.base-select__menu {
  position: absolute;
  z-index: 60;
  top: calc(100% + 4px);
  left: 0;
  min-width: 100%;
  max-height: 240px;
  margin: 0;
  padding: var(--space-1);
  list-style: none;
  overflow-y: auto;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  box-shadow: var(--shadow-floating);
}
.base-select__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 8px 10px;
  font-size: 13px;
  color: var(--text-secondary);
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  transition:
    color var(--duration-fast) var(--ease-standard),
    background-color var(--duration-fast) var(--ease-standard);
}
.base-select__option:hover,
.base-select__option.is-active {
  color: var(--text-primary);
  background: var(--bg-secondary);
}
.base-select__option.is-selected {
  color: var(--accent-primary);
  font-weight: 600;
}
.base-select.is-disabled .base-select__trigger {
  opacity: 0.6;
  cursor: not-allowed;
}
.select-pop-enter-active,
.select-pop-leave-active {
  transition:
    opacity var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}
.select-pop-enter-from,
.select-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@media (max-width: 767px) {
  .base-select__option {
    min-height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .base-select__chevron,
  .select-pop-enter-active,
  .select-pop-leave-active {
    transition: none;
  }
}
</style>
