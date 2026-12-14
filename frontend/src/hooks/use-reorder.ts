import { useState, useCallback, useEffect, useRef } from 'react'

export function useReorder<T extends { id: string }>(items: T[], options?: { field?: string }) {
  const field = options?.field ?? 'order'
  const [optimisticItems, setOptimisticItems] = useState(items)
  const [serverItems, setServerItems] = useState(items)

  // Só sincroniza quando a referência realmente muda. Sem isso, callers que
  // passam `data ?? []` (array novo a cada render) causam loop infinito de
  // setState -> render -> effect ("Maximum update depth exceeded").
  const prevItems = useRef(items)
  useEffect(() => {
    if (prevItems.current !== items) {
      prevItems.current = items
      // Espelhar os props no estado é intencional aqui: a guarda de referência
      // garante que o setState roda no máximo uma vez por mudança real (sem
      // cascata), e é o que evita o loop descrito acima.
      /* eslint-disable react-hooks/set-state-in-effect */
      setServerItems(items)
      setOptimisticItems(items)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [items])

  const reorder = useCallback(
    (activeIndex: number, overIndex: number) => {
      if (activeIndex === overIndex) return

      const updated = [...optimisticItems]
      const [moved] = updated.splice(activeIndex, 1)
      updated.splice(overIndex, 0, moved)

      const reordered = updated.map((item, i) => ({
        ...item,
        [field]: i,
      }))

      setOptimisticItems(reordered)
      return reordered
    },
    [optimisticItems, field]
  )

  const reset = useCallback(() => {
    setOptimisticItems(serverItems)
  }, [serverItems])

  return {
    optimisticItems,
    reorder,
    reset,
    setOptimisticItems,
  }
}
