'use strict'

const panel = document.getElementById('health')
const state = document.getElementById('state')
const detail = document.getElementById('detail')
const check = document.getElementById('check')

function show(kind, title, message) {
  panel.dataset.state = kind
  state.textContent = title
  detail.textContent = message
}

check.addEventListener('click', async () => {
  if (check.disabled) return
  check.disabled = true
  check.textContent = 'Проверяем…'
  show('pending', 'Проверяем соединение', 'Ждём ответа от сервера Luma.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  const start = performance.now()
  try {
    const response = await fetch('https://luma-pocket-social.odi44972.workers.dev/health', {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal
    })
    if (!response.ok) {
      show('error', 'Сервер вернул ошибку', 'Попробуйте ещё раз через минуту.')
      return
    }
    const result = await response.json()
    if (result?.ok !== true) {
      show('error', 'Сервис не подтвердил готовность', 'Попробуйте ещё раз через минуту.')
      return
    }
    const elapsed = Math.round(performance.now() - start)
    const time = new Date().toLocaleTimeString('ru-RU')
    show('ok', 'Сервер доступен', 'Ответ за ' + elapsed + ' мс · ' + time)
  } catch (err) {
    if (controller.signal.aborted) {
      show('error', 'Сервер не ответил за 8 секунд', 'Повторите проверку чуть позже.')
    } else if (err instanceof SyntaxError) {
      show('error', 'Не удалось прочитать ответ', 'Повторите проверку чуть позже.')
    } else {
      show('error', 'Нет соединения с сервером', 'Проверьте доступ к интернету и попробуйте снова.')
    }
  } finally {
    clearTimeout(timeout)
    check.textContent = 'Проверить снова'
    check.disabled = false
  }
})
panel.hidden = false
