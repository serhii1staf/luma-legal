'use strict'

// Match Plimray's profile-url.js exactly. A numeric @handle is still a username.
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
const english = !/^ru(?:-|$)/i.test(navigator.language || 'ru')
const promptTitle = english ? 'Open profile' : 'Открыть профиль'
if (english) {
  document.documentElement.lang = 'en'
  const home = document.querySelector('.brand'), status = document.querySelector('.more')
  home.href = '../en/'
  home.setAttribute('aria-label', 'Plimray home')
  status.href = '../en/status/'
  status.textContent = 'Service status'
  document.querySelector('label').textContent = 'Enter a username with @ or a profile number like p/123.'
  error.textContent = 'Use 3–30 letters (a–z), digits or underscores after @. Numbers after p/ cannot start with zero.'
  lookup.querySelector('button').textContent = 'Continue'
  lookup.querySelector('.hint').textContent = 'This device checks the format locally.'
  launch.textContent = 'Open in Plimray'
  document.querySelector('nav').setAttribute('aria-label', 'Documents')
  const [privacy, terms] = document.querySelectorAll('nav a')
  privacy.href = '../en/#privacy'
  privacy.textContent = 'Privacy'
  terms.href = '../en/#terms'
  terms.textContent = 'Terms'
}

function showError(invalid) {
  error.hidden = !invalid
  handle.setAttribute('aria-invalid', String(invalid))
}

function render() {
  // Pages cannot send frame-ancestors. Leave interactive controls hidden in embeds.
  if (self !== top) return
  const fragment = location.hash.slice(1)
  const target = profileTarget(fragment)
  // The legacy link uses only a fragment. Do not retain trackers in copied URLs.
  if (location.search) {
    const clean = new URL(location.href)
    clean.search = ''
    try { history.replaceState(history.state, '', clean.href) } catch {}
  }
  launch.removeAttribute('href')
  handle.value = ''
  profile.hidden = !target
  lookup.hidden = !!target
  document.getElementById('person').hidden = !!target
  title.textContent = target ? target.title : promptTitle
  document.title = title.textContent + ' · Plimray'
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
