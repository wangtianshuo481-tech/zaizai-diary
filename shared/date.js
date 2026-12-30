;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
function localDate(date = new Date()) {
  const two = n => String(n).padStart(2, '0')
  return [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-')
}
const api = { localDate }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).date = api
})()
