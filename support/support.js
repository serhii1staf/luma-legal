'use strict'
const copy = document.querySelector('.copy')
const email = document.querySelector('.email')
const label = copy.textContent
let reset
copy.addEventListener('click', async () => {
  clearTimeout(reset)
  try {
    await navigator.clipboard.writeText(email.textContent)
    copy.textContent = copy.dataset.done
  } catch {
    const range = document.createRange()
    range.selectNodeContents(email)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    copy.textContent = copy.dataset.help
  }
  reset = setTimeout(() => { copy.textContent = label }, 3000)
})
copy.hidden = false

// A link from Premium should reveal the exact answer on either host.
// Carry only known FAQ IDs to the other language, never an arbitrary hash.
const supportLanguage = document.querySelector('.language')
const supportPath = supportLanguage.getAttribute('href')
function revealAnswer() {
  const item = document.getElementById(location.hash.slice(1))
  const answer = item?.tagName === 'DETAILS' ? item : null
  supportLanguage.href = supportPath + (answer ? '#' + answer.id : '')
  if (!answer || answer.open) return
  // The primary writing guide may have opened this same answer.
  requestAnimationFrame(() => {
    if (answer.open || location.hash !== '#' + answer.id) return
    answer.open = true
    answer.scrollIntoView({block:'start'})
  })
}
window.addEventListener('hashchange', revealAnswer)
revealAnswer()
