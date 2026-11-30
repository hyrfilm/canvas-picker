import type { CanvasPicker, Picker } from './index.js'
import { getLookup } from './lookup-access.js'

export interface LookupOptions<T> {
  getId?: (target: T) => string | undefined
}

export function createLookup<T>(picker: Picker<T>, { getId }: LookupOptions<T> = {}) {
  const lookup = getLookup<T>(picker)
  return {
    getTarget(id: string): T | undefined {
      let match: T | undefined
      for (const target of lookup.targets()) {
        const name = getId?.(target) ?? (typeof target === 'string' ? target : undefined)
        if (name !== id) continue
        if (match !== undefined) throw new Error(`Multiple picker targets have ID "${id}"`)
        match = target
      }
      return match
    },
  }
}

export function findPoint<T>(picker: Picker<T>, target: NoInfer<T>) {
  return getLookup<T>(picker).findPoint(target)
}

export function findClientPoint<T>(picker: CanvasPicker<T>, target: NoInfer<T>) {
  return getLookup<T>(picker).findClientPoint(target)
}
