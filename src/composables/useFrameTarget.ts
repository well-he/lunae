import { onMounted, ref, type Ref } from 'vue'

/** #app-frame 由 App.vue 自身渲染，Teleport 目标需在挂载后再解析 */
export function useFrameTarget(): Ref<HTMLElement | null> {
  const target = ref<HTMLElement | null>(null)
  onMounted(() => {
    target.value = document.getElementById('app-frame')
  })
  return target
}
