import {
  matchSorter,
  matchSorterWithRankInfo,
  rankings,
  defaultBaseSortFn,
  getItemValues,
  MatchSorterOptions,
  type KeyOption,
  type RankedItem,
} from '../'

type TestCase = {
  input: [Array<unknown>, string, MatchSorterOptions?]
  output: Array<unknown>
  only?: boolean
  skip?: boolean
}

const tests: Record<string, TestCase> = {
  'returns an empty array with a string that matches no items': {
    input: [['Chakotay', 'Charzard'], 'nomatch'],
    output: [],
  },
  'returns the items that match': {
    input: [['Chakotay', 'Brunt', 'Charzard'], 'Ch'],
    output: ['Chakotay', 'Charzard'],
  },
  'returns items that match in the best order': {
    input: [
      [
        'The Tail of Two Cities 1', // acronym
        'tTOtc', // equal
        'ttotc', // case-sensitive-equal
        'The 1-ttotc-2 container', // contains
        'The Tail of Forty Cities', // match
        'The Tail of Two Cities', // acronym2
        'kebab-ttotc-case', // case string
        'Word starts with ttotc-first right?', // wordStartsWith
        'The Tail of Fifty Cities', // match2
        'no match', // no match
        'The second 3-ttotc-4 container', // contains2
        'ttotc-starts with', // startsWith
        'Another word starts with ttotc-second, super!', // wordStartsWith2
        'ttotc-2nd-starts with', // startsWith2
        'TTotc', // equal2,
      ],
      'ttotc',
    ],
    output: [
      'ttotc', // case-sensitive-equal
      'tTOtc', // equal
      'TTotc', // equal2
      'ttotc-2nd-starts with', // startsWith
      'ttotc-starts with', // startsWith2
      'Another word starts with ttotc-second, super!', // wordStartsWith
      'kebab-ttotc-case', // wordStartsWith after a hyphen
      'The 1-ttotc-2 container', // wordStartsWith after a hyphen
      'The second 3-ttotc-4 container', // wordStartsWith after a hyphen
      'Word starts with ttotc-first right?', // wordStartsWith2
      'The Tail of Two Cities', // acronym
      'The Tail of Two Cities 1', // acronym2
      'The Tail of Fifty Cities', // match
      'The Tail of Forty Cities', // match2
    ],
  },
  'no match for single character inputs that are not equal': {
    input: [['abc'], 'd'],
    output: [],
  },
  'can handle objects when specifying a key': {
    input: [
      [{name: 'baz'}, {name: 'bat'}, {name: 'foo'}],
      'ba',
      {keys: ['name']},
    ],
    output: [{name: 'bat'}, {name: 'baz'}],
  },
  'can handle multiple keys specified': {
    input: [
      [
        {name: 'baz', reverse: 'zab'},
        {name: 'bat', reverse: 'tab'},
        {name: 'foo', reverse: 'oof'},
        {name: 'bag', reverse: 'gab'},
      ],
      'ab',
      {keys: ['name', 'reverse']},
    ],
    output: [
      {name: 'bag', reverse: 'gab'},
      {name: 'bat', reverse: 'tab'},
      {name: 'baz', reverse: 'zab'},
    ],
  },
  'with multiple keys specified, all other things being equal, it prioritizes key index over alphabetizing':
    {
      input: [
        [
          {first: 'not', second: 'not', third: 'match'},
          {first: 'not', second: 'not', third: 'not', fourth: 'match'},
          {first: 'not', second: 'match'},
          {first: 'match', second: 'not'},
        ],
        'match',
        {keys: ['first', 'second', 'third', 'fourth']},
      ],
      output: [
        {first: 'match', second: 'not'},
        {first: 'not', second: 'match'},
        {first: 'not', second: 'not', third: 'match'},
        {first: 'not', second: 'not', third: 'not', fourth: 'match'},
      ],
    },
  'can handle the number 0 as a property value': {
    input: [
      [
        {name: 'A', age: 0},
        {name: 'B', age: 1},
        {name: 'C', age: 2},
        {name: 'D', age: 3},
      ],
      '0',
      {keys: ['age']},
    ],
    output: [{name: 'A', age: 0}],
  },
  'can handle object with nested keys': {
    input: [
      [
        {name: {first: 'baz'}},
        {name: {first: 'bat'}},
        {name: {first: 'foo'}},
        {name: null},
        {},
        null,
      ],
      'ba',
      {keys: ['name.first']},
    ],
    output: [{name: {first: 'bat'}}, {name: {first: 'baz'}}],
  },
  'can handle object with an array of values with nested keys with a specific index':
    {
      input: [
        [
          {
            aliases: [
              {name: {first: 'baz'}},
              {name: {first: 'foo'}},
              {name: null},
            ],
          },
          {aliases: [{name: {first: 'foo'}}, {name: {first: 'bat'}}, null]},
          {aliases: [{name: {first: 'foo'}}, {name: {first: 'foo'}}]},
          {aliases: null},
          {},
          null,
        ],
        'ba',
        {keys: ['aliases.0.name.first']},
      ],
      output: [
        {
          aliases: [
            {name: {first: 'baz'}},
            {name: {first: 'foo'}},
            {name: null},
          ],
        },
      ],
    },
  'can handle object with an array of values with nested keys with a wildcard':
    {
      input: [
        [
          {
            aliases: [
              {name: {first: 'baz'}},
              {name: {first: 'foo'}},
              {name: null},
            ],
          },
          {aliases: [{name: {first: 'foo'}}, {name: {first: 'bat'}}, null]},
          {aliases: [{name: {first: 'foo'}}, {name: {first: 'foo'}}]},
          {aliases: null},
          {},
          null,
        ],
        'ba',
        {keys: ['aliases.*.name.first']},
      ],
      output: [
        {
          aliases: [
            {name: {first: 'baz'}},
            {name: {first: 'foo'}},
            {name: null},
          ],
        },
        {aliases: [{name: {first: 'foo'}}, {name: {first: 'bat'}}, null]},
      ],
    },
  'can handle property callback': {
    input: [
      [{name: {first: 'baz'}}, {name: {first: 'bat'}}, {name: {first: 'foo'}}],
      'ba',
      {
        keys: [
          ((item: {name: {first: string}}) => item.name.first) as (
            item: unknown,
          ) => string,
        ],
      },
    ],
    output: [{name: {first: 'bat'}}, {name: {first: 'baz'}}],
  },
  'can handle keys that are an array of values': {
    input: [
      [
        {favoriteIceCream: ['mint', 'chocolate']},
        {favoriteIceCream: ['candy cane', 'brownie']},
        {favoriteIceCream: ['birthday cake', 'rocky road', 'strawberry']},
      ],
      'cc',
      {keys: ['favoriteIceCream']},
    ],
    output: [
      {favoriteIceCream: ['candy cane', 'brownie']},
      {favoriteIceCream: ['mint', 'chocolate']},
    ],
  },
  'can handle keys that are an array of values with a wildcard': {
    input: [
      [
        {favoriteIceCream: ['mint', 'chocolate']},
        {favoriteIceCream: ['candy cane', 'brownie']},
        {favoriteIceCream: ['birthday cake', 'rocky road', 'strawberry']},
      ],
      'cc',
      {keys: ['favoriteIceCream.*']},
    ],
    output: [
      {favoriteIceCream: ['candy cane', 'brownie']},
      {favoriteIceCream: ['mint', 'chocolate']},
    ],
  },
  'can handle nested keys that are an array of values': {
    input: [
      [
        {favorite: {iceCream: ['mint', 'chocolate']}},
        {favorite: {iceCream: ['candy cane', 'brownie']}},
        {favorite: {iceCream: ['birthday cake', 'rocky road', 'strawberry']}},
      ],
      'cc',
      {keys: ['favorite.iceCream']},
    ],
    output: [
      {favorite: {iceCream: ['candy cane', 'brownie']}},
      {favorite: {iceCream: ['mint', 'chocolate']}},
    ],
  },
  'can handle nested keys that are an array of values with a wildcard': {
    input: [
      [
        {favorite: {iceCream: ['mint', 'chocolate']}},
        {favorite: {iceCream: ['candy cane', 'brownie']}},
        {favorite: {iceCream: ['birthday cake', 'rocky road', 'strawberry']}},
      ],
      'cc',
      {keys: ['favorite.iceCream.*']},
    ],
    output: [
      {favorite: {iceCream: ['candy cane', 'brownie']}},
      {favorite: {iceCream: ['mint', 'chocolate']}},
    ],
  },
  'can handle nested keys that are an array of objects with a single wildcard':
    {
      input: [
        [
          {
            favorite: {
              iceCream: [
                {tastes: ['vanilla', 'mint']},
                {tastes: ['vanilla', 'chocolate']},
              ],
            },
          },
          {
            favorite: {
              iceCream: [
                {tastes: ['vanilla', 'candy cane']},
                {tastes: ['vanilla', 'brownie']},
              ],
            },
          },
          {
            favorite: {
              iceCream: [
                {tastes: ['vanilla', 'birthday cake']},
                {tastes: ['vanilla', 'rocky road']},
                {tastes: ['strawberry']},
              ],
            },
          },
        ],
        'cc',
        {keys: ['favorite.iceCream.*.tastes']},
      ],
      output: [
        {
          favorite: {
            iceCream: [
              {tastes: ['vanilla', 'candy cane']},
              {tastes: ['vanilla', 'brownie']},
            ],
          },
        },
        {
          favorite: {
            iceCream: [
              {tastes: ['vanilla', 'mint']},
              {tastes: ['vanilla', 'chocolate']},
            ],
          },
        },
      ],
    },
  'can handle nested keys that are an array of objects with two wildcards': {
    input: [
      [
        {
          favorite: {
            iceCream: [
              {tastes: ['vanilla', 'mint']},
              {tastes: ['vanilla', 'chocolate']},
            ],
          },
        },
        {
          favorite: {
            iceCream: [
              {tastes: ['vanilla', 'candy cane']},
              {tastes: ['vanilla', 'brownie']},
            ],
          },
        },
        {
          favorite: {
            iceCream: [
              {tastes: ['vanilla', 'birthday cake']},
              {tastes: ['vanilla', 'rocky road']},
              {tastes: ['strawberry']},
            ],
          },
        },
      ],
      'cc',
      {keys: ['favorite.iceCream.*.tastes.*']},
    ],
    output: [
      {
        favorite: {
          iceCream: [
            {tastes: ['vanilla', 'candy cane']},
            {tastes: ['vanilla', 'brownie']},
          ],
        },
      },
      {
        favorite: {
          iceCream: [
            {tastes: ['vanilla', 'mint']},
            {tastes: ['vanilla', 'chocolate']},
          ],
        },
      },
    ],
  },
  'can handle keys with a maxRanking': {
    input: [
      [
        {tea: 'Earl Grey', alias: 'A'},
        {tea: 'Assam', alias: 'B'},
        {tea: 'Black', alias: 'C'},
      ],
      'A',
      {
        keys: ['tea', {maxRanking: rankings.STARTS_WITH, key: 'alias'}],
      },
    ],
    // without maxRanking, Earl Grey would come first because the alias "A" would be CASE_SENSITIVE_EQUAL
    // `tea` key comes before `alias` key, so Assam comes first even though both match as STARTS_WITH
    output: [
      {tea: 'Assam', alias: 'B'},
      {tea: 'Earl Grey', alias: 'A'},
      {tea: 'Black', alias: 'C'},
    ],
  },
  'can handle keys with a minRanking': {
    input: [
      [
        {tea: 'Milk', alias: 'moo'},
        {tea: 'Oolong', alias: 'B'},
        {tea: 'Green', alias: 'C'},
      ],
      'oo',
      {keys: ['tea', {minRanking: rankings.EQUAL, key: 'alias'}]},
    ],
    // minRanking bumps Milk up to EQUAL from CONTAINS (alias)
    // Oolong matches as STARTS_WITH
    // Green is missing due to no match
    output: [
      {tea: 'Milk', alias: 'moo'},
      {tea: 'Oolong', alias: 'B'},
    ],
  },
  'when using arrays of values, when things are equal, the one with the higher key index wins':
    {
      input: [
        [
          {favoriteIceCream: ['mint', 'chocolate']},
          {favoriteIceCream: ['chocolate', 'brownie']},
        ],
        'chocolate',
        {keys: ['favoriteIceCream']},
      ],
      output: [
        {favoriteIceCream: ['chocolate', 'brownie']},
        {favoriteIceCream: ['mint', 'chocolate']},
      ],
    },
  'when providing a rank threshold of NO_MATCH, it returns all of the items': {
    input: [
      ['orange', 'apple', 'grape', 'banana'],
      'ap',
      {threshold: rankings.NO_MATCH},
    ],
    output: ['apple', 'grape', 'banana', 'orange'],
  },
  'when providing a rank threshold of EQUAL, it returns only the items that are equal':
    {
      input: [
        ['google', 'airbnb', 'apple', 'apply', 'app'],
        'app',
        {threshold: rankings.EQUAL},
      ],
      output: ['app'],
    },
  'when providing a rank threshold of CASE_SENSITIVE_EQUAL, it returns only case-sensitive equal matches':
    {
      input: [
        ['google', 'airbnb', 'apple', 'apply', 'app', 'aPp', 'App'],
        'app',
        {threshold: rankings.CASE_SENSITIVE_EQUAL},
      ],
      output: ['app'],
    },
  'when providing a rank threshold of WORD_STARTS_WITH, it returns only the items that are equal':
    {
      input: [
        ['fiji apple', 'google', 'app', 'crabapple', 'apple', 'apply'],
        'app',
        {threshold: rankings.WORD_STARTS_WITH},
      ],
      output: ['app', 'apple', 'apply', 'fiji apple'],
    },
  'when providing a rank threshold of WORD_STARTS_WITH, correctly return items that have a word after a suffix':
    {
      input: [
        [
          'fiji apple',
          'google',
          'app',
          'crabapple',
          'apple',
          'apply',
          'snappy apple',
        ],
        'app',
        {threshold: rankings.WORD_STARTS_WITH},
      ],
      output: ['app', 'apple', 'apply', 'fiji apple', 'snappy apple'],
    },
  'word starts with applies after a hyphen or non-space whitespace': {
    input: [
      ['foobar', 'foo-bar', 'foo\tbar', 'foo\nbar', 'foo\u0085bar', 'x bar'],
      'bar',
      {threshold: rankings.WORD_STARTS_WITH},
    ],
    output: ['foo\tbar', 'foo\nbar', 'foo\u0085bar', 'foo-bar', 'x bar'],
  },
  'when providing a rank threshold of ACRONYM, it returns only the items that meet the rank':
    {
      input: [
        ['apple', 'atop', 'alpaca', 'vamped'],
        'ap',
        {threshold: rankings.ACRONYM},
      ],
      output: ['apple'],
    },
  'keeps non-BMP initials intact when matching acronyms': {
    input: [['𠮷野 太郎', '山田 太郎'], '𠮷太', {threshold: rankings.ACRONYM}],
    output: ['𠮷野 太郎'],
  },
  'defaults to ignore diacritics': {
    input: [
      ['jalapeño', 'à la carte', 'café', 'papier-mâché', 'à la mode'],
      'aa',
    ],
    output: ['jalapeño', 'à la carte', 'à la mode', 'papier-mâché'],
  },
  'takes diacritics in account when keepDiacritics specified as true': {
    input: [
      ['jalapeño', 'à la carte', 'papier-mâché', 'à la mode'],
      'aa',
      {keepDiacritics: true},
    ],
    output: ['jalapeño', 'à la carte'],
  },
  'matches decomposed (NFD) Hangul with a composed (NFC) query': {
    // '홍길동' as macOS writes it in file names: one jamo per code point
    input: [
      ['\u1112\u1169\u11BC\u1100\u1175\u11AF\u1103\u1169\u11BC', '김철수'],
      '홍길',
    ],
    output: ['\u1112\u1169\u11BC\u1100\u1175\u11AF\u1103\u1169\u11BC'],
  },
  'matches a decomposed (NFD) query against composed (NFC) items': {
    input: [['café', 'cafeteria'], 'cafe\u0301', {keepDiacritics: true}],
    output: ['café'],
  },
  'matches vocalized Arabic (harakat) with an unvocalized query': {
    input: [
      [
        '\u0645\u064F\u062D\u064E\u0645\u0651\u064E\u062F',
        '\u0623\u062D\u0645\u062F',
      ],
      '\u0645\u062D\u0645\u062F',
      {threshold: rankings.CONTAINS},
    ],
    output: ['\u0645\u064F\u062D\u064E\u0645\u0651\u064E\u062F'],
  },
  'matches an unvocalized Arabic item with a vocalized query': {
    input: [
      ['\u0645\u062D\u0645\u062F', '\u0623\u062D\u0645\u062F'],
      '\u0645\u064F\u062D\u064E\u0645\u0651\u064E\u062F',
      {threshold: rankings.CONTAINS},
    ],
    output: ['\u0645\u062D\u0645\u062F'],
  },
  'matches an Arabic name with a hamza when the query leaves it out': {
    input: [['أحمد', 'محمود'], 'احمد', {threshold: rankings.EQUAL}],
    output: ['أحمد'],
  },
  'matches an Arabic name without a hamza when the query has it': {
    input: [['احمد', 'محمود'], 'أحمد', {threshold: rankings.EQUAL}],
    output: ['احمد'],
  },
  'ignores the hamza and the madda on every Arabic letter': {
    input: [
      ['إسلام القرآن مسؤول قائد', 'محمود'],
      'اسلام القران مسوول قايد',
      {threshold: rankings.EQUAL},
    ],
    output: ['إسلام القرآن مسؤول قائد'],
  },
  'keeps the hamza when keepDiacritics is specified as true': {
    input: [['أحمد', 'احمد'], 'احمد', {keepDiacritics: true}],
    output: ['احمد'],
  },
  'ignores an accent that has no composed (NFC) letter': {
    // the Yoruba name Ṣẹ́gun: Unicode has ẹ and é, but no letter with both marks
    input: [
      ['\u1E62\u1EB9\u0301gun', 'Seguin'],
      'segun',
      {threshold: rankings.EQUAL},
    ],
    output: ['\u1E62\u1EB9\u0301gun'],
  },
  'keeps an accent without a composed letter when keepDiacritics is true': {
    input: [['\u1EB9\u0301', '\u1EB9'], '\u1EB9\u0301', {keepDiacritics: true}],
    output: ['\u1EB9\u0301'],
  },
  'matches the start of a Greek word when the query ends with a capital sigma':
    {
      input: [['ΣΩΣΤΟ', 'ΛΑΘΟΣ'], 'ΣΩΣ', {threshold: rankings.STARTS_WITH}],
      output: ['ΣΩΣΤΟ'],
    },
  'matches a Greek final sigma (ς) with a query that uses σ': {
    input: [['Γιώργος', 'Μαρία'], 'γιώργοσ', {threshold: rankings.EQUAL}],
    output: ['Γιώργος'],
  },
  'matches pointed Hebrew (niqqud) with an unpointed query': {
    input: [
      ['\u05E9\u05C1\u05B8\u05DC\u05D5\u05B9\u05DD', '\u05E9\u05E0\u05D4'],
      '\u05E9\u05DC\u05D5\u05DD',
      {threshold: rankings.CONTAINS},
    ],
    output: ['\u05E9\u05C1\u05B8\u05DC\u05D5\u05B9\u05DD'],
  },
  'matches an accented Latin letter that remove-accents misses': {
    input: [['Mỹ Tho', 'Cần Thơ'], 'my tho', {threshold: rankings.EQUAL}],
    output: ['Mỹ Tho'],
  },
  'matches an unaccented item with an accent that remove-accents misses': {
    input: [['My Tho', 'Can Tho'], 'Mỹ Tho', {threshold: rankings.EQUAL}],
    output: ['My Tho'],
  },
  'ignores every accent of a value that remove-accents misses': {
    input: [
      ['Ṣuḥba papȳrus Kṝta', 'Mars'],
      'suhba papyrus krta',
      {threshold: rankings.EQUAL},
    ],
    output: ['Ṣuḥba papȳrus Kṝta'],
  },
  'maps the base letter of an accent that remove-accents misses': {
    input: [['Ǣlfrēd', 'Alfred'], 'aelfred', {threshold: rankings.EQUAL}],
    output: ['Ǣlfrēd'],
  },
  'matches Latin letters that have no decomposed form': {
    input: [['Đà Nẵng', 'Łódź'], 'da nang', {threshold: rankings.EQUAL}],
    output: ['Đà Nẵng'],
  },
  'matches the German ß when the query writes it as ss': {
    input: [['Straße', 'Strand'], 'strasse', {threshold: rankings.EQUAL}],
    output: ['Straße'],
  },
  'matches ss when the query writes it as ß': {
    input: [['STRASSE', 'Strand'], 'straße', {threshold: rankings.EQUAL}],
    output: ['STRASSE'],
  },
  'matches ß with a lower case ss, case-sensitively': {
    input: [
      ['Straße', 'StraSSe'],
      'Strasse',
      {threshold: rankings.CASE_SENSITIVE_EQUAL},
    ],
    output: ['Straße'],
  },
  'matches the capital ẞ with an upper case SS, case-sensitively': {
    input: [
      ['GROẞ', 'GROß', 'GROss'],
      'GROSS',
      {threshold: rankings.CASE_SENSITIVE_EQUAL},
    ],
    output: ['GROẞ'],
  },
  'matches a query that stops between the two letters of ß': {
    input: [['Straße', 'Strand'], 'stras', {threshold: rankings.STARTS_WITH}],
    output: ['Straße'],
  },
  'keeps ß and ss apart when diacritics are kept': {
    input: [['Straße', 'Strasse'], 'strasse', {keepDiacritics: true}],
    output: ['Strasse'],
  },
  'keeps every accent when keepDiacritics is specified as true': {
    input: [['Mỹ Tho', 'My Tho'], 'my tho', {keepDiacritics: true}],
    output: ['My Tho'],
  },
  'keeps the marks of Cyrillic letters that remove-accents does not map': {
    input: [['їжа', 'іжа'], 'іжа'],
    output: ['іжа'],
  },
  'keeps the marks of Greek letters': {
    input: [['άλφα', 'αλφα'], 'αλφα'],
    output: ['αλφα'],
  },
  'sorts items based on how closely they match': {
    input: [
      ['Antigua and Barbuda', 'India', 'Bosnia and Herzegovina', 'Indonesia'],
      'Ina',
    ],
    output: [
      // these are sorted based on how closes their letters are to one another based on the input
      //    contains              2           6               8
      'Bosnia and Herzegovina',
      'India',
      'Indonesia',
      'Antigua and Barbuda',
      // though, technically, `India` comes up first because it matches with STARTS_WITH...
    ],
  },
  'sort when search value is absent': {
    input: [
      [
        {tea: 'Milk', alias: 'moo'},
        {tea: 'Oolong', alias: 'B'},
        {tea: 'Green', alias: 'C'},
      ],
      '',
      {keys: ['tea']},
    ],
    output: [
      {tea: 'Green', alias: 'C'},
      {tea: 'Milk', alias: 'moo'},
      {tea: 'Oolong', alias: 'B'},
    ],
  },
  'only match when key meets threshold': {
    input: [
      [
        {name: 'Fred', color: 'Orange'},
        {name: 'Jen', color: 'Red'},
      ],
      'ed',
      {
        keys: [{threshold: rankings.STARTS_WITH, key: 'name'}, 'color'],
      },
    ],
    output: [{name: 'Jen', color: 'Red'}],
  },
  'should match when key threshold is lower than the default threshold': {
    input: [
      [
        {name: 'Fred', color: 'Orange'},
        {name: 'Jen', color: 'Red'},
      ],
      'ed',
      {
        keys: ['name', {threshold: rankings.CONTAINS, key: 'color'}],
        threshold: rankings.STARTS_WITH,
      },
    ],
    output: [{name: 'Jen', color: 'Red'}],
  },
  'should match on another key when the best key misses its threshold': {
    input: [
      [
        {id: '123', name: 'Order 12 for Bob'},
        {id: '456', name: 'Refund'},
        {id: '12', name: 'Order 7'},
      ],
      '12',
      {
        keys: [{threshold: rankings.EQUAL, key: 'id'}, 'name'],
      },
    ],
    output: [
      {id: '12', name: 'Order 7'},
      {id: '123', name: 'Order 12 for Bob'},
    ],
  },
  'case insensitive cyrillic match': {
    input: [['Привет', 'Лед'], 'л'],
    output: ['Лед'],
  },
  'should sort same ranked items alphabetically while when mixed with diacritics':
    {
      input: [
        [
          'jalapeño',
          'anothernodiacritics',
          'à la carte',
          'nodiacritics',
          'café',
          'papier-mâché',
          'à la mode',
        ],
        'z',
        {
          threshold: rankings.NO_MATCH,
        },
      ],
      output: [
        'à la carte',
        'à la mode',
        'anothernodiacritics',
        'café',
        'jalapeño',
        'nodiacritics',
        'papier-mâché',
      ],
    },
  'returns objects in their original order': {
    input: [
      [
        {country: 'Italy', counter: 3},
        {country: 'Italy', counter: 2},
        {country: 'Italy', counter: 1},
      ],
      'Italy',
      {keys: ['country', 'counter']},
    ],
    output: [
      {country: 'Italy', counter: 3},
      {country: 'Italy', counter: 2},
      {country: 'Italy', counter: 1},
    ],
  },
  'supports a custom baseSort function for tie-breakers': {
    input: [
      ['appl', 'C apple', 'B apple', 'A apple', 'app', 'applebutter'],
      'apple',
      {baseSort: (a, b) => (a.index < b.index ? -1 : 1)},
    ],
    output: ['applebutter', 'C apple', 'B apple', 'A apple'],
  },
  'sorts simple items alphabetically': {
    input: [[`a'd`, 'a-c', 'a_b', 'a a'], ''],
    output: ['a a', 'a_b', 'a-c', `a'd`],
  },
  'can work around non space separated words': {
    input: [
      [
        {name: 'Janice_Kurtis'},
        {name: 'Fred_Mertz'},
        {name: 'George_Foreman'},
        {name: 'Jen_Smith'},
      ],
      'js',
      {
        keys: [
          ((item: {name: string}) => item.name.replace(/_/g, ' ')) as (
            item: unknown,
          ) => string,
        ],
      },
    ],
    output: [{name: 'Jen_Smith'}, {name: 'Janice_Kurtis'}],
  },
  'support a custom sortRankedValues function to overriding all sorting functionality':
    {
      input: [
        ['appl', 'C apple', 'B apple', 'A apple', 'app', 'applebutter'],
        '',
        {
          sorter: rankedItems => {
            return [...rankedItems].reverse()
          },
        },
      ],
      output: ['applebutter', 'app', 'A apple', 'B apple', 'C apple', 'appl'],
    },
}

for (const [
  title,
  {input, output, only = false, skip = false},
] of Object.entries<TestCase>(tests)) {
  const testFn = () => expect(matchSorter(...input)).toEqual(output)

  if (only) {
    test.only(title, testFn)
  } else if (skip) {
    test.skip(title, testFn)
  } else {
    test(title, testFn)
  }
}

test('a fuzzy match cannot combine surrogate halves from different characters', () => {
  const smile = '\u{1F604}'
  const thinking = '\u{1F914}'
  const bell = '\u{1F514}'
  const items = [smile, thinking, smile + thinking, thinking + smile, bell]

  expect(matchSorter(items, bell)).toEqual([bell])
})

test('fuzzy matches require whole code points alongside other characters', () => {
  const bell = '\u{1F514}'
  const items = ['a-\u{1F604}\u{1F914}-b', `a-${bell}-b`]

  expect(matchSorter(items, `a${bell}b`)).toEqual([`a-${bell}-b`])
})

test('can return ranked items with ranking metadata attached', () => {
  const rankedResults: Array<RankedItem<{tea: string; alias: string}>> =
    matchSorterWithRankInfo(
      [
        {tea: 'Earl Grey', alias: 'A'},
        {tea: 'Assam', alias: 'B'},
        {tea: 'Black', alias: 'C'},
      ],
      'A',
      {
        keys: ['tea', {maxRanking: rankings.STARTS_WITH, key: 'alias'}],
      },
    )

  expect(rankedResults).toEqual([
    {
      item: {tea: 'Assam', alias: 'B'},
      rankedValue: 'Assam',
      rank: rankings.STARTS_WITH,
      keyIndex: 0,
      keyThreshold: undefined,
      index: 1,
    },
    {
      item: {tea: 'Earl Grey', alias: 'A'},
      rankedValue: 'A',
      rank: rankings.STARTS_WITH,
      keyIndex: 1,
      keyThreshold: undefined,
      index: 0,
    },
    {
      item: {tea: 'Black', alias: 'C'},
      rankedValue: 'Black',
      rank: rankings.CONTAINS,
      keyIndex: 0,
      keyThreshold: undefined,
      index: 2,
    },
  ])
})

test('getItemValues returns top-level numeric values as strings', () => {
  const values: Array<string> = getItemValues({id: 120}, 'id')
  expect(values).toEqual(['120'])
})

test('getItemValues returns array values as strings and skips nulls', () => {
  const values: Array<string> = getItemValues({ids: [120, null, 110]}, 'ids')
  expect(values).toEqual(['120', '110'])
})

test('getItemValues returns nested values as strings and skips nulls', () => {
  expect(getItemValues({product: {id: 120}}, 'product.id')).toEqual(['120'])
  expect(getItemValues({product: {ids: [null, 0]}}, 'product.ids')).toEqual([
    '0',
  ])
})

test('getItemValues normalizes callback and wildcard values', () => {
  const item = {ids: [120, undefined, 110]}
  expect(
    getItemValues(item, () => item.ids as unknown as Array<string>),
  ).toEqual(['120', '110'])
  expect(getItemValues({ids: [120, null, 110]}, 'ids.*')).toEqual([
    '120',
    '110',
  ])
})

test('nested numeric keys provide strings to custom tie-breakers', () => {
  const items = [{product: {id: 120}}, {product: {id: 110}}]
  const sorted = matchSorter(items, '1', {
    keys: ['product.id'],
    baseSort: (a, b) => a.rankedValue.localeCompare(b.rankedValue),
  })

  expect(sorted.map(item => item.product.id)).toEqual([110, 120])
})

test('nested arrays report a matching zero as a string and skip nulls', () => {
  const items = [{product: {ids: [null, 0]}}]
  const options = {keys: ['product.ids']}

  expect(matchSorterWithRankInfo(items, '0', options)).toMatchObject([
    {rankedValue: '0', rank: rankings.CASE_SENSITIVE_EQUAL},
  ])
  expect(matchSorter(items, 'null', options)).toEqual([])
})

test('can return ranked items without passing options', () => {
  expect(matchSorterWithRankInfo(['hello', 'hey', 'sup'], 'h')).toEqual([
    {
      item: 'hello',
      rankedValue: 'hello',
      rank: rankings.STARTS_WITH,
      keyIndex: -1,
      keyThreshold: undefined,
      index: 0,
    },
    {
      item: 'hey',
      rankedValue: 'hey',
      rank: rankings.STARTS_WITH,
      keyIndex: -1,
      keyThreshold: undefined,
      index: 1,
    },
  ])
})

describe('key order tie-breaking with array values', () => {
  type Fruit = {name: string; tags: Array<string>}
  const fruits: Array<Fruit> = [
    {name: 'Apple', tags: ['fruit']},
    {name: 'Pear', tags: ['fruit', 'green', 'apple-like']},
  ]
  const tagKeys: Array<[string, KeyOption<Fruit>]> = [
    ['string key', 'tags'],
    ['object key', {key: 'tags'}],
    ['object key with minRanking', {key: 'tags', minRanking: rankings.MATCHES}],
    ['function key', item => item.tags],
  ]

  test.each(tagKeys)(
    'a match on an earlier array-valued key wins same-rank ties (%s)',
    (_label, tagsKey) => {
      const ranked = matchSorterWithRankInfo(fruits, 'app', {
        keys: [tagsKey, 'name'],
      })
      expect(
        ranked.map(({item, rank, keyIndex}) => [item.name, rank, keyIndex]),
      ).toEqual([
        ['Pear', rankings.STARTS_WITH, 0],
        ['Apple', rankings.STARTS_WITH, 1],
      ])
      expect(
        matchSorter(fruits, 'app', {keys: [tagsKey, 'name']}).map(
          ({name}) => name,
        ),
      ).toEqual(['Pear', 'Apple'])
    },
  )

  test('a match on an earlier nested wildcard key wins same-rank ties', () => {
    const items = [
      {name: 'Apple', aliases: [{label: 'fruit'}]},
      {
        name: 'Pear',
        aliases: [{label: 'fruit'}, {label: 'green'}, {label: 'apple-like'}],
      },
    ]
    const ranked = matchSorterWithRankInfo(items, 'app', {
      keys: ['aliases.*.label', 'name'],
    })
    expect(ranked.map(({item, keyIndex}) => [item.name, keyIndex])).toEqual([
      ['Pear', 0],
      ['Apple', 1],
    ])
  })

  test('maxRanking on an earlier array-valued key still applies', () => {
    const ranked = matchSorterWithRankInfo(fruits, 'app', {
      keys: [{key: 'tags', maxRanking: rankings.CONTAINS}, 'name'],
    })
    expect(
      ranked.map(({item, rank, keyIndex}) => [item.name, rank, keyIndex]),
    ).toEqual([
      ['Apple', rankings.STARTS_WITH, 1],
      ['Pear', rankings.CONTAINS, 0],
    ])
  })

  test('element position within an array still breaks ties before baseSort', () => {
    const items = [
      {name: 'first', tags: ['zz', 'apple']},
      {name: 'second', tags: ['apricot', 'zz']},
    ]
    const baseSort = jest.fn(defaultBaseSortFn)
    // baseSort alone would put "apple" (first) ahead of "apricot" (second)
    expect(
      matchSorter(items, 'ap', {keys: ['tags'], baseSort}).map(
        ({name}) => name,
      ),
    ).toEqual(['second', 'first'])
    expect(baseSort).not.toHaveBeenCalled()
    // the earlier key still wins over an earlier array position
    expect(
      matchSorter(items, 'ap', {keys: ['name', 'tags']}).map(({name}) => name),
    ).toEqual(['second', 'first'])
  })

  test('element position ties are not affected by the length of earlier keys', () => {
    const items = [
      {name: 'first', aliases: ['x', 'y', 'z'], tags: ['apple']},
      {name: 'second', aliases: [], tags: ['zz', 'apricot']},
    ]
    expect(
      matchSorterWithRankInfo(items, 'ap', {keys: ['aliases', 'tags']}).map(
        ({item, keyIndex}) => [item.name, keyIndex],
      ),
    ).toEqual([
      ['first', 1],
      ['second', 1],
    ])
  })

  test('baseSort breaks ties when key and element position are equal', () => {
    const items = [
      {name: 'first', tags: ['apple']},
      {name: 'second', tags: ['apricot']},
    ]
    expect(
      matchSorter(items, 'ap', {
        keys: ['tags'],
        baseSort: (a, b) => b.index - a.index,
      }).map(({name}) => name),
    ).toEqual(['second', 'first'])
  })

  test('custom sorters receive keyIndex as the position in keys', () => {
    const sorter = jest.fn((rankedItems: Array<RankedItem<Fruit>>) =>
      [...rankedItems].sort((a, b) => b.keyIndex - a.keyIndex),
    )
    expect(
      matchSorter(fruits, 'app', {keys: ['tags', 'name'], sorter}).map(
        ({name}) => name,
      ),
    ).toEqual(['Apple', 'Pear'])
    expect(
      sorter.mock.calls[0]?.[0].map(({item, keyIndex}) => [
        item.name,
        keyIndex,
      ]),
    ).toEqual([
      ['Apple', 1],
      ['Pear', 0],
    ])
  })
})

/*
eslint
  jest/prefer-each: "off",
  jest/valid-title: "off",
  jest/no-disabled-tests: "off",
  jest/no-focused-tests: "off",
  @typescript-eslint/no-unsafe-call: "off",
  @typescript-eslint/no-unsafe-member-access: "off"
*/

test('ranks suffixes between word starts and ordinary substrings when opted in', () => {
  const items = [
    'amelkerstatning',
    'soyamelk',
    'samelkesoyamelk',
    'plant melk',
    'melkesjokolade',
    'MELK',
    'melk',
  ]
  const results = matchSorterWithRankInfo(items, 'melk', {
    threshold: rankings.ENDS_WITH,
  })

  expect(results.map(({item, rank}) => [item, rank])).toEqual([
    ['melk', rankings.CASE_SENSITIVE_EQUAL],
    ['MELK', rankings.EQUAL],
    ['melkesjokolade', rankings.STARTS_WITH],
    ['plant melk', rankings.WORD_STARTS_WITH],
    ['samelkesoyamelk', rankings.ENDS_WITH],
    ['soyamelk', rankings.ENDS_WITH],
  ])
})

test('preserves default suffix ranks, order, and existing ranking values', () => {
  const {ENDS_WITH, ...historicalRankings} = rankings
  expect(ENDS_WITH).toBe(3.5)
  expect(historicalRankings).toEqual({
    CASE_SENSITIVE_EQUAL: 7,
    EQUAL: 6,
    STARTS_WITH: 5,
    WORD_STARTS_WITH: 4,
    CONTAINS: 3,
    ACRONYM: 2,
    MATCHES: 1,
    NO_MATCH: 0,
  })

  const items = ['soyamelk', 'amelkerstatning']
  expect(matchSorter(items, 'melk')).toEqual(['amelkerstatning', 'soyamelk'])
  expect(matchSorterWithRankInfo(items, 'melk').map(({rank}) => rank)).toEqual([
    rankings.CONTAINS,
    rankings.CONTAINS,
  ])
})

test('uses the effective suffix threshold for each key', () => {
  const items = [
    {name: 'morsmelkerstatning', alias: 'soyamelk'},
    {name: 'rismelk', alias: 'unrelated'},
  ]
  const results = matchSorterWithRankInfo(items, 'melk', {
    keys: [{key: 'name', threshold: rankings.ENDS_WITH}, 'alias'],
    threshold: rankings.CONTAINS,
  })
  expect(results.map(({rankedValue, rank}) => [rankedValue, rank])).toEqual([
    ['rismelk', rankings.ENDS_WITH],
    ['soyamelk', rankings.CONTAINS],
  ])

  expect(
    matchSorter(items, 'melk', {
      keys: ['name'],
      threshold: rankings.ENDS_WITH,
    }),
  ).toEqual([items[1]])
})

test('applies the configured diacritic handling to suffix comparisons', () => {
  const items = ['cafeteria', 'cybercafé']
  expect(matchSorter(items, 'CAFE', {threshold: rankings.ENDS_WITH})).toEqual([
    'cafeteria',
    'cybercafé',
  ])
  expect(
    matchSorter(items, 'CAFE', {
      threshold: rankings.ENDS_WITH,
      keepDiacritics: true,
    }),
  ).toEqual(['cafeteria'])
})

test('matches mixed string and array values independently of wildcard order', () => {
  const single = {email: 'sales@example.org'}
  const multiple = {email: ['help@example.org', 'team@example.org']}
  const keys = ['contacts.*.email']

  for (const contacts of [
    [single, multiple],
    [multiple, single],
  ]) {
    const items = [{contacts}]
    expect(
      matchSorter(items, 'team@example.org', {keys, threshold: rankings.EQUAL}),
    ).toEqual(items)
    expect(matchSorter(items, ',', {keys})).toEqual([])
  }
})

test('preserves the order of large mixed wildcard results', () => {
  const contacts = Array<{email: string | Array<string>}>(150000).fill({
    email: 'sales@example.org',
  })
  contacts[contacts.length - 1] = {
    email: ['help@example.org', 'team@example.org'],
  }

  const emails = getItemValues({contacts}, 'contacts.*.email')
  expect(emails).toHaveLength(contacts.length + 1)
  expect(emails.slice(-3)).toEqual([
    'sales@example.org',
    'help@example.org',
    'team@example.org',
  ])
})

test.each<[string, KeyOption<{tags: Array<string | null | undefined>}>]>([
  ['an array key', 'tags'],
  ['a wildcard key', 'tags.*'],
  ['a callback', item => item.tags as Array<string>],
])('ignores null and undefined in the values of %s', (_, key) => {
  const items = [{tags: [null, 'red']}, {tags: ['blue', undefined]}]
  expect(matchSorter(items, 'null', {keys: [key]})).toEqual([])
  expect(matchSorter(items, 'und', {keys: [key]})).toEqual([])
  expect(matchSorter(items, 'blue', {keys: [key]})).toEqual([items[1]])
})

test('matches values of class getters and other inherited properties', () => {
  class Person {
    first: string
    last: string

    constructor(first: string, last: string) {
      this.first = first
      this.last = last
    }

    get name() {
      return `${this.first} ${this.last}`
    }

    get initials() {
      return [this.first.charAt(0), this.last.charAt(0)]
    }
  }
  class Team {
    people: Array<Person>

    constructor(people: Array<Person>) {
      this.people = people
    }

    get lead() {
      return this.people[0]
    }

    get members() {
      return this.people
    }
  }
  const people = [new Person('Janice', 'Smith'), new Person('Fred', 'Astaire')]
  expect(matchSorter(people, 'fred', {keys: ['name']})).toEqual([people[1]])
  expect(matchSorter(people, 'j', {keys: ['initials']})).toEqual([people[0]])

  const teams = [new Team([people[0]]), new Team([people[1]])]
  expect(matchSorter(teams, 'fred', {keys: ['lead.name']})).toEqual([teams[1]])
  expect(getItemValues(teams[0], 'lead.initials')).toEqual(['J', 'S'])
  expect(matchSorter(teams, 'fred', {keys: ['members.*.name']})).toEqual([
    teams[1],
  ])

  const defaults = {color: 'red', size: 'large'}
  const inherits = Object.create(defaults) as typeof defaults
  const shadows = Object.create(defaults) as Partial<typeof defaults>
  shadows.color = 'blue'
  shadows.size = undefined
  const items = [inherits, shadows]
  expect(matchSorter(items, 'red', {keys: ['color']})).toEqual([inherits])
  expect(matchSorter(items, 'large', {keys: ['size']})).toEqual([inherits])
})

test('does not match inherited functions, missing values or the prototype', () => {
  class Tag {
    label: string
    shades: Array<string>

    constructor(label: string) {
      this.label = label
      this.shades = []
    }

    describe() {
      return `a ${this.label} tag`
    }

    get shade() {
      return this.shades[0]
    }
  }
  const item = {
    tag: new Tag('red'),
    tags: ['red'],
    created: new Date(0),
    action: () => 'run',
  }

  for (const key of [
    'constructor',
    '__proto__',
    'tag.describe',
    'tag.shade',
    'tag.__proto__',
    'tags.values',
    'tags.*.trim',
    'created.__proto__',
    'action.arguments',
  ]) {
    expect(getItemValues(item, key)).toEqual([])
  }
  expect(getItemValues(item.created, '__proto__')).toEqual([])
  expect(getItemValues(null, 'name')).toEqual([])
  expect(getItemValues({tags: [null]}, 'tags.*.name')).toEqual([])
  expect(getItemValues({tag: null}, 'tag.name')).toEqual([])
})
