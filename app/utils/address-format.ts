/** Splits an address into groups of 4 characters for reading aloud and comparing. */
export function addressGroups(value: string, size = 4): string[] {
  const groups: string[] = []
  for (let index = 0; index < value.length; index += size) groups.push(value.slice(index, index + size))
  return groups
}

/** For each group of `actual`, whether it differs from the group at the same position in `expected`. */
export function differingGroups(expected: string, actual: string, size = 4): boolean[] {
  const want = addressGroups(expected, size)
  return addressGroups(actual, size).map((group, index) => group !== want[index])
}
