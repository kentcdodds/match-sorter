/**
 * @name match-sorter
 * @license MIT license.
 * @copyright (c) 2020 Kent C. Dodds
 * @author Kent C. Dodds <me@kentcdodds.com> (https://kentcdodds.com)
 */
import removeAccents from 'remove-accents'

type KeyAttributes = {
  threshold?: Ranking
  maxRanking: Ranking
  minRanking: Ranking
}
interface RankingInfo {
  rankedValue: string
  rank: Ranking
  keyIndex: number
  keyThreshold: Ranking | undefined
}

interface ValueGetterKey<ItemType> {
  (item: ItemType): string | Array<string>
}
interface IndexedItem<ItemType> {
  item: ItemType
  index: number
}
interface RankedItem<ItemType> extends RankingInfo, IndexedItem<ItemType> {}

interface BaseSorter<ItemType> {
  (a: RankedItem<ItemType>, b: RankedItem<ItemType>): number
}

interface Sorter<ItemType> {
  (matchItems: Array<RankedItem<ItemType>>): Array<RankedItem<ItemType>>
}

interface KeyAttributesOptions<ItemType> {
  key?: string | ValueGetterKey<ItemType>
  threshold?: Ranking
  maxRanking?: Ranking
  minRanking?: Ranking
}

type KeyOption<ItemType> =
  KeyAttributesOptions<ItemType> | ValueGetterKey<ItemType> | string

interface MatchSorterOptions<ItemType = unknown> {
  keys?: ReadonlyArray<KeyOption<ItemType>>
  threshold?: Ranking
  baseSort?: BaseSorter<ItemType>
  keepDiacritics?: boolean
  sorter?: Sorter<ItemType>
}
type IndexableByString = Record<string, unknown>

const rankings = {
  CASE_SENSITIVE_EQUAL: 7,
  EQUAL: 6,
  STARTS_WITH: 5,
  WORD_STARTS_WITH: 4,
  ENDS_WITH: 3.5,
  CONTAINS: 3,
  ACRONYM: 2,
  MATCHES: 1,
  NO_MATCH: 0,
} as const

type Ranking = (typeof rankings)[keyof typeof rankings]

const defaultBaseSortFn: BaseSorter<unknown> = (a, b) =>
  String(a.rankedValue).localeCompare(String(b.rankedValue))

// position of the matched value within its key's values, used as a tie-breaker
const keyValueIndexes = new WeakMap<object, number>()

/**
 * Takes an array of items and a value and returns a new array with the items that match the given value
 * @param {Array} items - the items to sort
 * @param {String} value - the value to use for ranking
 * @param {Object} options - Some options to configure the sorter
 * @return {Array} - the new sorted array
 */
function matchSorter<ItemType = string>(
  items: ReadonlyArray<ItemType>,
  value: string,
  options: MatchSorterOptions<ItemType> = {},
): Array<ItemType> {
  return getRankedItems(items, value, options).map(({item}) => item)
}

/**
 * Takes an array of items and a value and returns ranked items with metadata attached
 * @param {Array} items - the items to sort
 * @param {String} value - the value to use for ranking
 * @param {Object} options - Some options to configure the sorter
 * @return {Array} - the new ranked array
 */
function matchSorterWithRankInfo<ItemType = string>(
  items: ReadonlyArray<ItemType>,
  value: string,
  options: MatchSorterOptions<ItemType> = {},
): Array<RankedItem<ItemType>> {
  return getRankedItems(items, value, options)
}

function getRankedItems<ItemType = string>(
  items: ReadonlyArray<ItemType>,
  value: string,
  options: MatchSorterOptions<ItemType>,
): Array<RankedItem<ItemType>> {
  const {
    keys,
    threshold = rankings.MATCHES,
    baseSort = defaultBaseSortFn,
    sorter = matchedItems =>
      matchedItems.sort((a, b) => sortRankedValues(a, b, baseSort)),
  } = options
  const matchedItems = items.reduce(reduceItemsToRanked, [])
  return sorter(matchedItems)

  function reduceItemsToRanked(
    matches: Array<RankedItem<ItemType>>,
    item: ItemType,
    index: number,
  ): Array<RankedItem<ItemType>> {
    const {keyValueIndex, ...rankingInfo} = getHighestRanking(
      item,
      keys,
      value,
      options,
    )
    const {rank, keyThreshold = threshold} = rankingInfo
    if (rank >= keyThreshold) {
      const rankedItem = {...rankingInfo, item, index}
      keyValueIndexes.set(rankedItem, keyValueIndex)
      matches.push(rankedItem)
    }
    return matches
  }
}

matchSorter.rankings = rankings
matchSorterWithRankInfo.rankings = rankings

/**
 * Gets the highest ranking for value for the given item based on its values for the given keys
 * @param {*} item - the item to rank
 * @param {Array} keys - the keys to get values from the item for the ranking
 * @param {String} value - the value to rank against
 * @param {Object} options - options to control the ranking
 * @return {{rank: Number, keyIndex: Number, keyThreshold: Number}} - the highest ranking
 */
function getHighestRanking<ItemType>(
  item: ItemType,
  keys: ReadonlyArray<KeyOption<ItemType>> | undefined,
  value: string,
  options: MatchSorterOptions<ItemType>,
): RankingInfo & {keyValueIndex: number} {
  if (!keys) {
    // if keys is not specified, then we assume the item given is ready to be matched
    const stringItem = item as unknown as string
    return {
      // ends up being duplicate of 'item' in matches but consistent
      rankedValue: stringItem,
      rank: getMatchRanking(stringItem, value, options),
      keyIndex: -1,
      keyValueIndex: 0,
      keyThreshold: options.threshold,
    }
  }
  const valuesToRank = getAllValuesToRank(item, keys)
  return valuesToRank.reduce(
    (
      {rank, rankedValue, keyIndex, keyValueIndex, keyThreshold},
      {
        itemValue,
        attributes,
        keyIndex: valueKeyIndex,
        keyValueIndex: valueIndex,
      },
    ) => {
      const {minRanking, maxRanking, threshold} = attributes
      const requiredRank = threshold ?? options.threshold ?? rankings.MATCHES
      let newRank = getMatchRanking(itemValue, value, options, requiredRank)
      let newRankedValue = rankedValue
      if (newRank < minRanking && newRank >= rankings.MATCHES) {
        newRank = minRanking
      } else if (newRank > maxRanking) {
        newRank = maxRanking
      }
      if (newRank > rank && newRank >= requiredRank) {
        rank = newRank
        keyIndex = valueKeyIndex
        keyValueIndex = valueIndex
        keyThreshold = threshold
        newRankedValue = itemValue
      }
      return {
        rankedValue: newRankedValue,
        rank,
        keyIndex,
        keyValueIndex,
        keyThreshold,
      }
    },
    {
      rankedValue: item as unknown as string,
      rank: rankings.NO_MATCH as Ranking,
      keyIndex: -1,
      keyValueIndex: -1,
      keyThreshold: options.threshold,
    },
  )
}

function* indexesOf(testString: string, stringToRank: string) {
  let index = -1
  while ((index = testString.indexOf(stringToRank, index + 1)) > -1) {
    yield index
  }
  return -1
}

/**
 * Gives a rankings score based on how well the two strings match.
 * @param {String} testString - the string to test against
 * @param {String} stringToRank - the string to rank
 * @param {Object} options - options for the match (like keepDiacritics for comparison)
 * @returns {Number} the ranking for how well stringToRank matches testString
 */
function getMatchRanking<ItemType>(
  testString: string,
  stringToRank: string,
  options: MatchSorterOptions<ItemType>,
  threshold = options.threshold,
): Ranking {
  testString = prepareValueForComparison(testString, options)
  stringToRank = prepareValueForComparison(stringToRank, options)

  // too long
  if (stringToRank.length > testString.length) {
    return rankings.NO_MATCH
  }

  // case sensitive equals
  if (testString === stringToRank) {
    return rankings.CASE_SENSITIVE_EQUAL
  }

  // Lower casing before further comparison
  testString = toLowerCase(testString)
  stringToRank = toLowerCase(stringToRank)

  // Use indexOf to check for equality/includes
  const indexesOfStringToRankInTestString = indexesOf(testString, stringToRank)
  const firstIndexOfStringToRankInTestStringResult =
    indexesOfStringToRankInTestString.next()
  const indexOfStringToRankInTestString =
    firstIndexOfStringToRankInTestStringResult.value

  // case insensitive equals
  if (
    testString.length === stringToRank.length &&
    indexOfStringToRankInTestString === 0
  ) {
    return rankings.EQUAL
  }

  // starts with
  if (indexOfStringToRankInTestString === 0) {
    return rankings.STARTS_WITH
  }

  // word starts with: a word can follow any whitespace or a hyphen
  // (getAcronym already treats a hyphen as a segment delimiter)
  let indexOfStringToRankInTestStringResult =
    firstIndexOfStringToRankInTestStringResult
  while (!indexOfStringToRankInTestStringResult.done) {
    if (
      indexOfStringToRankInTestStringResult.value > 0 &&
      /[\s\u0085-]/.test(
        testString[indexOfStringToRankInTestStringResult.value - 1],
      )
    ) {
      return rankings.WORD_STARTS_WITH
    }

    indexOfStringToRankInTestStringResult =
      indexesOfStringToRankInTestString.next()
  }

  // contains
  if (indexOfStringToRankInTestString > 0) {
    if (threshold === rankings.ENDS_WITH && testString.endsWith(stringToRank)) {
      return rankings.ENDS_WITH
    }
    return rankings.CONTAINS
  } else if (stringToRank.length === 1) {
    // If the only character in the given stringToRank
    //   isn't even contained in the testString, then
    //   it's definitely not a match.
    return rankings.NO_MATCH
  }

  // acronym
  if (getAcronym(testString).includes(stringToRank)) {
    return rankings.ACRONYM
  }

  // will return a number between rankings.MATCHES and
  // rankings.MATCHES + 1 depending  on how close of a match it is.
  return getClosenessRanking(testString, stringToRank)
}

/**
 * Generates an acronym for a string.
 *
 * Segment starts ︱ at the beginning of the phrase, after a **space**, or after a **hyphen**.
 * We capture the first non-delimiter character of every segment and skip runs of delimiters.
 *
 * @example
 *   getAcronym('The Tail-spin Test')  // → "TTsT"
 *   getAcronym('edge-case')           // → "ec"
 *   getAcronym('multiple  spaces')    // → "ms"
 *
 * @param {String} string the string for which to produce the acronym
 * @returns {String} the acronym
 */
function getAcronym(string: string): string {
  let acronym = ''
  let prev = ' ' // virtual delimiter so the very first char qualifies

  for (const ch of string) {
    const prevWasDelimiter = prev === ' ' || prev === '-'
    const currIsDelimiter = ch === ' ' || ch === '-'

    if (prevWasDelimiter && !currIsDelimiter) {
      acronym += ch
    }
    prev = ch
  }

  return acronym
}

/**
 * Returns a score based on how spread apart the
 * characters from the stringToRank are within the testString.
 * A number close to rankings.MATCHES represents a loose match. A number close
 * to rankings.MATCHES + 1 represents a tighter match.
 * @param {String} testString - the string to test against
 * @param {String} stringToRank - the string to rank
 * @returns {Number} the number between rankings.MATCHES and
 * rankings.MATCHES + 1 for how well stringToRank matches testString
 */
function getClosenessRanking(
  testString: string,
  stringToRank: string,
): Ranking {
  let firstIndex = -1
  let nextIndex = 0

  // Iterate by code point so a surrogate pair must match as a unit.
  for (const character of stringToRank) {
    const index = testString.indexOf(character, nextIndex)
    if (index === -1) return rankings.NO_MATCH
    if (firstIndex === -1) firstIndex = index
    nextIndex = index + character.length
  }

  // Keep the original distance between the first and last UTF-16 units.
  const spread = nextIndex - 1 - firstIndex
  return (rankings.MATCHES + 1 / spread) as Ranking
}

/**
 * Sorts items that have a rank, index, and keyIndex
 * @param {Object} a - the first item to sort
 * @param {Object} b - the second item to sort
 * @return {Number} -1 if a should come first, 1 if b should come first, 0 if equal
 */
function sortRankedValues<ItemType>(
  a: RankedItem<ItemType>,
  b: RankedItem<ItemType>,
  baseSort: BaseSorter<ItemType>,
): number {
  const aFirst = -1
  const bFirst = 1
  const {rank: aRank, keyIndex: aKeyIndex} = a
  const {rank: bRank, keyIndex: bKeyIndex} = b
  const same = aRank === bRank
  if (same) {
    if (aKeyIndex === bKeyIndex) {
      const aKeyValueIndex = keyValueIndexes.get(a) as number
      const bKeyValueIndex = keyValueIndexes.get(b) as number
      if (aKeyValueIndex !== bKeyValueIndex) {
        return aKeyValueIndex < bKeyValueIndex ? aFirst : bFirst
      }
      // use the base sort function as a tie-breaker
      return baseSort(a, b)
    } else {
      return aKeyIndex < bKeyIndex ? aFirst : bFirst
    }
  } else {
    return aRank > bRank ? aFirst : bFirst
  }
}

/**
 * Prepares value for comparison by stringifying it, composing it to Unicode NFC
 * (so a decomposed string, like a macOS file name, matches its composed form)
 * and removing diacritics (if specified)
 * @param {String} value - the value to clean
 * @param {Object} options - {keepDiacritics: whether to remove diacritics}
 * @return {String} the prepared value
 */
// remove-accents only maps Latin letters, so Arabic harakat (and the superscript
// alef) and Hebrew cantillation/niqqud would otherwise stay in the string and
// make an unvocalized query miss a vocalized item. So would an accent that NFC
// has no composed letter for, like the acute in the Yoruba ẹ́. Marks of other
// scripts are kept because there they change the letter (e.g. Devanagari vowel
// signs).
const OPTIONAL_MARKS_RE =
  /[\u0300-\u036F\u064B-\u065F\u0670\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g

// remove-accents misses some accented Latin letters (e.g. the Vietnamese ỹ and ỷ),
// so the ones left after it are replaced with their base letter, which is the
// first character of their decomposed (NFD) form. The same goes for the Arabic
// letters that NFC composes with a hamza or a madda (أ إ آ ؤ ئ), which are among
// the optional marks above but are no longer separate marks at this point.
const ACCENTED_LETTER_RE =
  /[\u00C0-\u024F\u1E00-\u1EFF\u0622-\u0626\u06C0\u06C2\u06D3]/g
const NON_ASCII_RE = /[\u0080-\uFFFF]/

function stripAccent(letter: string) {
  // ß has no decomposed form and remove-accents leaves it alone. German writes
  // it as "ss" where the letter is not available ("ß".toUpperCase() is "SS").
  // The capital ẞ becomes "SS", so it still equals an upper case "SS"
  // case-sensitively.
  if (letter === 'ß') return 'ss'
  if (letter === 'ẞ') return 'SS'
  const base = letter.normalize('NFD').charAt(0)
  // the base letter can be one that remove-accents maps (ǣ -> æ -> ae)
  return base !== letter && NON_ASCII_RE.test(base) ? removeAccents(base) : base
}

// Greek writes the lowercase sigma as ς at the end of a word and as σ elsewhere,
// and String#toLowerCase does the same with a capital Σ. A query can stop in the
// middle of a word of the item, so both forms are compared as σ.
const FINAL_SIGMA_RE = /ς/g

function toLowerCase(value: string) {
  value = value.toLowerCase()
  // checking first keeps this fast for the many values without a final sigma
  return value.includes('ς') ? value.replace(FINAL_SIGMA_RE, 'σ') : value
}

function prepareValueForComparison<ItemType>(
  value: string,
  {keepDiacritics}: MatchSorterOptions<ItemType>,
): string {
  // value might not actually be a string at this point (we don't get to choose)
  // so part of preparing the value for comparison is ensure that it is a string
  value = `${value}`.normalize('NFC') // toString
  if (!keepDiacritics && NON_ASCII_RE.test(value)) {
    value = removeAccents(value)
      .replace(ACCENTED_LETTER_RE, stripAccent)
      .replace(OPTIONAL_MARKS_RE, '')
  }
  return value
}

/**
 * Gets value for key in item at arbitrarily nested keypath
 * @param {Object} item - the item
 * @param {Object|Function} key - the potentially nested keypath or property callback
 * @return {Array} - an array containing the value(s) at the nested keypath
 */
function getItemValues<ItemType>(
  item: ItemType,
  key: KeyOption<ItemType>,
): Array<string> {
  if (typeof key === 'object') {
    key = key.key as string
  }
  let value: string | Array<string> | null | unknown
  if (typeof key === 'function') {
    value = key(item)
  } else if (item == null) {
    value = null
  } else if (Object.hasOwnProperty.call(item, key)) {
    value = (item as IndexableByString)[key]
  } else if (key.includes('.')) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    return getNestedValues<ItemType>(key, item)
  } else {
    value = getInheritedValue(item, key)
  }

  // because `value` can also be undefined
  if (value == null) {
    return []
  }
  if (Array.isArray(value)) {
    return normalizeItemValues(value)
  }
  return [String(value)]
}

/**
 * Normalizes resolved values to the strings `getItemValues` promises to
 * return: null and undefined entries are skipped (matching how a top-level
 * null resolves to no values) and everything else is stringified, just like
 * a top-level scalar value is.
 * @param values - the raw values resolved for a key
 * @return the values as strings, without null or undefined entries
 */
function normalizeItemValues(values: Array<unknown>): Array<string> {
  const result: Array<string> = []
  for (const value of values) {
    if (value != null) {
      result.push(String(value))
    }
  }
  return result
}

/**
 * Gets the value of a key that is not an own property of the item, like one
 * from a class getter. Only objects are read this way. Inherited functions
 * (such as `constructor` or an array's `values`) and the prototype itself are
 * not values to match, so they are ignored.
 * @param item - the item, which the callers have checked is not null
 * @param key - the name of the property
 * @return the inherited value, if there is one
 */
function getInheritedValue(item: unknown, key: string): unknown {
  if (typeof item !== 'object' || key === '__proto__') return null
  const value = (item as IndexableByString)[key]
  return typeof value === 'function' ? null : value
}

/**
 * Given path: "foo.bar.baz"
 * And item: {foo: {bar: {baz: 'buzz'}}}
 *   -> 'buzz'
 * @param path a dot-separated set of keys
 * @param item the item to get the value from
 */
function getNestedValues<ItemType>(
  path: string,
  item: ItemType,
): Array<string> {
  const keys = path.split('.')

  type ValueA = Array<ItemType | IndexableByString | string>
  let values: ValueA = [item]

  for (let i = 0, I = keys.length; i < I; i++) {
    const nestedKey = keys[i]
    let nestedValues: ValueA = []

    for (let j = 0, J = values.length; j < J; j++) {
      const nestedItem = values[j]

      if (nestedItem == null) continue

      if (Object.hasOwnProperty.call(nestedItem, nestedKey)) {
        const nestedValue = (nestedItem as IndexableByString)[nestedKey]
        if (nestedValue != null) {
          nestedValues.push(nestedValue as IndexableByString | string)
        }
      } else if (nestedKey === '*') {
        // ensure that values is an array
        nestedValues = nestedValues.concat(nestedItem)
      } else {
        const nestedValue = getInheritedValue(nestedItem, nestedKey)
        if (nestedValue != null) {
          nestedValues.push(nestedValue as IndexableByString | string)
        }
      }
    }

    values = nestedValues
  }

  // An implicit wildcard at the end of the path flattens one level.
  // Avoid spreading large arrays into a call or requiring Array.flat on Node 10.
  const firstArray = values.findIndex(Array.isArray)
  if (firstArray === -1) return normalizeItemValues(values)

  const result = values.slice(0, firstArray) as Array<string>
  for (let i = firstArray; i < values.length; i++) {
    const value = values[i] as string | Array<string>
    if (Array.isArray(value)) {
      for (const entry of value) result.push(entry)
    } else {
      result.push(value)
    }
  }
  return normalizeItemValues(result)
}

/**
 * Gets all the values for the given keys in the given item and returns an array of those values
 * @param item - the item from which the values will be retrieved
 * @param keys - the keys to use to retrieve the values
 * @return objects with {itemValue, attributes, keyIndex, keyValueIndex}
 */
function getAllValuesToRank<ItemType>(
  item: ItemType,
  keys: ReadonlyArray<KeyOption<ItemType>>,
) {
  const allValues: Array<{
    itemValue: string
    attributes: KeyAttributes
    keyIndex: number
    keyValueIndex: number
  }> = []
  for (let j = 0, J = keys.length; j < J; j++) {
    const key = keys[j]
    const attributes = getKeyAttributes(key)
    const itemValues: Array<string> = getItemValues(item, key)
    for (let i = 0, I = itemValues.length; i < I; i++) {
      const itemValue = itemValues[i]
      allValues.push({
        itemValue,
        attributes,
        keyIndex: j,
        keyValueIndex: i,
      })
    }
  }
  return allValues
}

const defaultKeyAttributes = {
  maxRanking: Infinity as Ranking,
  minRanking: -Infinity as Ranking,
}
/**
 * Gets all the attributes for the given key
 * @param key - the key from which the attributes will be retrieved
 * @return object containing the key's attributes
 */
function getKeyAttributes<ItemType>(key: KeyOption<ItemType>): KeyAttributes {
  if (typeof key === 'string') {
    return defaultKeyAttributes
  }
  return {...defaultKeyAttributes, ...key}
}

export {
  matchSorter,
  matchSorterWithRankInfo,
  rankings,
  defaultBaseSortFn,
  getItemValues,
}

export type {
  MatchSorterOptions,
  KeyAttributesOptions,
  KeyOption,
  KeyAttributes,
  RankingInfo,
  RankedItem,
  ValueGetterKey,
}

/*
eslint
  no-continue: "off",
*/
