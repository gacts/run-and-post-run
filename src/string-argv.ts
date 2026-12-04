/**
 * Parse a string into an array of arguments
 *
 * Gotten from https://github.com/mccormicka/string-argv, LICENSE: MIT
 *
 * @param value{string}
 * @return {string[]}
 */
export default function parseArgsStringToArgv(value?: string) {
  // ([^\s'"]([^\s'"]*(['"])([\s\S]*?)\3)+[^\s'"]*) Matches unquoted tokens containing nested quotes until the first unquoted space
  // [^\s'"]+                                        Matches plain unquoted tokens without spaces or quotes
  // (['"])([\s\S]*?)\5                              Matches "quoted text" or 'quoted text' and captures the inner content in group 6
  // `\3` and `\5` are backreferences to the opening quote style (' or ")
  const myRegexp = /([^\s'"]([^\s'"]*(['"])([\s\S]*?)\3)+[^\s'"]*)|[^\s'"]+|(['"])([\s\S]*?)\5/gi
  const myString = value || ''

  const myArray = []

  let match
  do {
    // Each call to exec returns the next regex match as an array
    match = myRegexp.exec(myString)
    if (match !== null) {
      // Index 1 in the array is the captured group if it exists
      // Index 0 is the matched text, which we use if no captured group exists
      myArray.push(match[1] || match[6] || match[0] || '')
    }
  } while (match !== null)

  return myArray
}
