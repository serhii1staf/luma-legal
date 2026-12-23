'use strict'

const t = (en, ru) => document.documentElement.lang === 'en' ? en : ru
const panel = document.getElementById('health')
const state = document.getElementById('state')
const detail = document.getElementById('detail')
const check = document.getElementById('check')
const idle = [state.textContent, detail.textContent, check.textContent]
let active = null

function show(kind, title, message) {
  panel.dataset.state = kind
  state.textContent = title
  detail.textContent = message
}

check.addEventListener('click', async () => {
  if (check.disabled) return
  check.disabled = true
  check.textContent = t('Checking…','Проверяем…')
  show('pending', t('Checking connection','Проверяем соединение'), t('Waiting for Plimray to respond.','Ждём ответа от сервера Plimray.'))
  const controller = new AbortController()
  active = controller
  const timeout = setTimeout(() => controller.abort(), 8000)
  const start = performance.now()
  try {
    const response = await fetch('https://luma-pocket-social.odi44972.workers.dev/health', {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal
    })
    if (active !== controller) return
    if (!response.ok) {
      show('error', t('The server returned an error','Сервер вернул ошибку'), t('Try again in a minute.','Попробуйте ещё раз через минуту.'))
      return
    }
    const result = await response.json()
    if (active !== controller) return
    if (result?.ok !== true) {
      show('error', t('Service not ready','Сервис не подтвердил готовность'), t('Try again in a minute.','Попробуйте ещё раз через минуту.'))
      return
    }
    const elapsed = Math.round(performance.now() - start)
    const time = new Date().toLocaleTimeString(t('en-US','ru-RU'))
    show('ok', t('Server available','Сервер доступен'), t('Response in ','Ответ за ') + elapsed + t(' ms · ',' мс · ') + time)
  } catch (err) {
    if (active !== controller) return
    if (controller.signal.aborted) {
      show('error', t('No response after 8 seconds','Сервер не ответил за 8 секунд'), t('Try again in a moment.','Повторите проверку чуть позже.'))
    } else if (err instanceof SyntaxError) {
      show('error', t('Could not read the response','Не удалось прочитать ответ'), t('Try again in a moment.','Повторите проверку чуть позже.'))
    } else {
      show('error', t('No connection to the server','Нет соединения с сервером'), t('Check your internet connection and try again.','Проверьте доступ к интернету и попробуйте снова.'))
    }
  } finally {
    clearTimeout(timeout)
    if (active === controller) {
      active = null
      check.textContent = t('Check again','Проверить снова')
      check.disabled = false
    }
  }
})
// A restored history entry must not show a stale success as a current check.
window.addEventListener('pagehide', () => {
  active?.abort()
  active = null
  show('idle', idle[0], idle[1])
  check.textContent = idle[2]
  check.disabled = false
})
if (self === top) panel.hidden = false
