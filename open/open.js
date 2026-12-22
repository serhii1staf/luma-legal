'use strict'

// Match Luma's profile-url.js exactly. A numeric @handle is still a username.
// Never decode fragments as URL text or use an incoming origin or scheme.
function profileTarget(fragment) {
  if (/^@[a-zA-Z0-9_]{3,30}$/.test(fragment)) {
    const name = fragment.slice(1).toLowerCase()
    return {title: '@' + name, href: 'lumapocket://username/' + name}
  }
  if (/^p\/[1-9][0-9]{0,15}$/.test(fragment)) {
    const id = Number(fragment.slice(2))
    if (Number.isSafeInteger(id)) {
      return {title: 'Профиль №' + id, href: 'lumapocket://profile/' + id}
    }
  }
  return null
}

const lookup = document.getElementById('lookup')
const handle = document.getElementById('handle')
const error = document.getElementById('error')
const profile = document.getElementById('profile')
const title = document.getElementById('title')
const launch = document.getElementById('launch')

function showError(invalid) {
  error.hidden = !invalid
  handle.setAttribute('aria-invalid', String(invalid))
}

function render() {
  const fragment = location.hash.slice(1)
  const target = profileTarget(fragment)
  launch.removeAttribute('href')
  handle.value = ''
  profile.hidden = !target
  lookup.hidden = !!target
  title.textContent = target ? target.title : 'Открыть профиль'
  showError(!!fragment && !target)
  if (target) launch.href = target.href
}

lookup.addEventListener('submit', event => {
  event.preventDefault()
  const fragment = handle.value
  if (!profileTarget(fragment)) {
    showError(true)
    handle.focus()
    return
  }
  location.hash = fragment
})
handle.addEventListener('input', () => showError(false))
window.addEventListener('hashchange', render)
render()
