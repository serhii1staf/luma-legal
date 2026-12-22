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
