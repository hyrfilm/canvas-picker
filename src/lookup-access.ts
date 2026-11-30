import type { Point } from './coordinates.js'

interface LookupAccess<T> {
  targets(): Iterable<T>
  findPoint(target: T): Point | undefined
  findClientPoint(target: T): Point | undefined
}

const access = new WeakMap<object, LookupAccess<unknown>>()

export function registerLookup<T>(picker: object, lookup: LookupAccess<T>) {
  access.set(picker, lookup as LookupAccess<unknown>)
}

export function getLookup<T>(picker: object): LookupAccess<T> {
  const lookup = access.get(picker)
  if (!lookup) throw new TypeError('Expected a picker created by createPicker')
  return lookup as LookupAccess<T>
}
