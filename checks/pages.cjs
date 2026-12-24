// node checks/pages.cjs with Playwright and its browser engines installed.
// Serve only local fixtures at a GitHub Pages project path. No live API calls.
const {strict: assert} = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const playwright = require('playwright')

const health = 'https://luma-pocket-social.odi44972.workers.dev/health'
const files = ['app.png', 'index.html', 'en/index.html', 'legal.js', 'legal.css', 'support/index.html', 'en/support/index.html', 'support/support.css', 'support/support.js', 'en/status/index.html', 'open/index.html', 'open/open.js', 'open/share.js', 'open/share.css', 'status/index.html', 'status/status.js', 'service.css']
for (const file of files.filter(f=>f.endsWith('.html'))) {
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8')
  assert.doesNotMatch(html.replace(health,''),/workers\.dev|github\.io|\bluma\b|\/metrics\//i)
  if(file.endsWith('status/index.html'))assert.ok(html.includes('connect-src '+health+';'))
  assert.match(html,/<meta name="referrer" content="no-referrer">/)
  assert.match(html,/<meta name="apple-mobile-web-app-title" content="Plimray">/)
  for (const rel of ['icon','apple-touch-icon']) {
    const links = [...html.matchAll(new RegExp('<link rel="'+rel+'" href="([^"]+)">','g'))]
    assert.equal(links.length,1,file+' '+rel)
    assert.equal(new URL(links[0][1],'https://example.invalid/luma-legal/'+file).href,
      'https://example.invalid/luma-legal/app.png',file+' '+rel)
  }
  assert.match(html,/http-equiv="Content-Security-Policy" content="default-src 'none';/)
  assert.doesNotMatch(html,/unsafe-inline|unsafe-eval|<style>|<script>|\son\w+=|\sstyle=/i)
}
const mime = {png:'image/png',html:'text/html', css:'text/css', js:'text/javascript'}
const server = http.createServer((req, res) => {
  const file = new URL(req.url,'http://localhost').pathname.replace(/^\/luma-legal\//,'').replace(/(^|\/)$/, '$1index.html')
  if (!files.includes(file)) return res.writeHead(404).end()
  res.writeHead(200, {'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8'})
  res.end(fs.readFileSync(path.join(__dirname, '..', file)))
})

async function run(engine, fixtureOrigin) {
  // Use the real Pages Origin but serve every request from our loopback fixture
  // or a controlled response. A local address is not a production CORS origin.
  const origin = 'https://serhii1staf.github.io'
  const base = origin+'/luma-legal/'
  const browser = await playwright[engine].launch()
  try {
    const context = await browser.newContext({locale:'ru-RU', serviceWorkers:'block', reducedMotion:'reduce'})
    const page = await context.newPage()
    const errors = [], requests = [], healthRequests = []
    let mode = 'ok', pending
    page.setDefaultTimeout(5000)
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', msg => {
      if (/Content.Security.Policy|violates the following|Refused to/i.test(msg.text())) errors.push(msg.text())
    })
    await page.context().route('**/*', async route => {
      const req = route.request()
      if (req.url() === health) {
        healthRequests.push(req)
        if (mode === 'timeout') {
          pending = route
          return
        }
        if (mode === 'offline') return route.abort()
        const payloads = {ok:'{"ok":true}', wrong:'{"ok":"true"}', invalid:'<html>'}
        return route.fulfill({status:mode === 'http' ? 503 : 200,
          headers:{'access-control-allow-origin':mode==='denied'?'https://plimray.com':origin,'content-type':'application/json','vary':'Origin'},
          body:payloads[mode] || payloads.ok})
      }
      requests.push(req.url())
      if (req.headers().referer) errors.push('Unexpected referrer header')
      if (req.url().startsWith(base)) {
        const response = await fetch(fixtureOrigin+new URL(req.url()).pathname,{redirect:'manual'})
        if (response.status!==200) errors.push(req.url())
        return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})
      }
      errors.push(req.url())
      return route.abort()
    })
    await page.addInitScript(() => {
      const original = window.fetch
      window.fetch = (url, options) => {
        window.checkOptions = {method:options.method, credentials:options.credentials,
          referrerPolicy:options.referrerPolicy, cache:options.cache, redirect:options.redirect}
        return original(url, options)
      }
    })
    async function sizes(name) {
      const mark=page.locator('header .brand img')
      assert.equal(await mark.evaluate(img=>img.src),base+'app.png')
      assert.ok(await mark.evaluate(img=>img.naturalWidth===288&&img.naturalHeight===288))
      for (const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]) {
        await page.setViewportSize({width,height})
        const bounds = await page.evaluate(() => ({
          width:document.documentElement.scrollWidth,
          controls:[...document.querySelectorAll('.panel a, .panel input, .panel button, .locale, .language, .copy, .email')]
            .map(n => n.getBoundingClientRect()).filter(r => r.width)
            .every(r => r.left>=0 && r.right<=innerWidth && r.height>=44)
        }))
        assert.ok(bounds.width<=width && bounds.controls, engine+' '+name+' '+width)
        if (process.env.CHECK_IMAGES && engine==='chromium' && (width===320 || width===1440)) {
          await page.screenshot({path:path.join(process.env.CHECK_IMAGES, name+'-'+width+'.png'),fullPage:true})
        }
      }
    }
    for(const lang of ['en','ru']){
      const root=base+(lang==='en'?'en/':'')
      await page.goto(root)
      const sender=page.locator('#plimray-mail')
      const protection=page.locator('#plimray-mail-privacy')
      const scope=await sender.innerText(),notice=await protection.innerText()
      for(const word of ['Plimray Mail','openid','email','gmail.send','Google'])assert.ok(scope.includes(word))
      assert.match(scope,lang==='ru'?/только проверочное письмо самому себе/:/only a test email to the same mailbox/)
      assert.match(scope,lang==='ru'?/не может читать письма/:/cannot access the inbox, read messages/)
      assert.match(notice,/Cloudflare/);assert.match(notice,/Limited Use/)
      assert.match(notice,lang==='ru'?/не продаём/:/do not sell/)
      const rules=protection.locator('a[rel="noreferrer"]')
      assert.deepEqual(await rules.evaluateAll(a=>a.map(x=>x.href)),[
        'https://support.google.com/accounts/answer/13533235?hl='+lang,'https://developers.google.com/terms/api-services-user-data-policy'])
      assert.equal(await protection.locator('a[href="support/"]').count(),1)
      assert.doesNotMatch(await page.locator('main').innerText(),/Восстановить пароль пока нельзя|Password recovery is not yet available/)
      const safety=page.locator('#mail-security'),provider=page.locator('#mail-provider')
      assert.match(await safety.locator('h3').innerText(),lang==='ru'?/10 минут/:/10 minutes/)
      assert.match(await safety.innerText(),lang==='ru'?/пяти ошибок/:/Five incorrect attempts/)
      assert.match(await page.locator('#mail-storage').innerText(),/HMAC/)
      assert.match(await provider.locator('h3').innerText(),lang==='ru'?/Resend.+30 дней/:/Resend.+30 days/)
      assert.match(await provider.innerText(),lang==='ru'?/США/:/United States/)
      assert.match(await page.locator('#mail-recovery').innerText(),lang==='ru'?/коды с обоих адресов/:/codes from both mailboxes/)
      assert.equal(await provider.locator('a[rel="noreferrer"]').count(),2)
      assert.equal(await page.locator('#mail-orders').count(),0)
      await page.locator('footer [href="support/"]').click()
      await page.waitForURL(root+'support/')
      await sizes('support-'+lang)
      const helpText=await page.locator('details').first().textContent()
      assert.match(helpText,lang==='ru'?/10 минут/:/10 minutes/)
      assert.doesNotMatch(helpText,/сбросить пароль в Plimray пока нельзя|currently offer password resets/i)
      const addr='plimrayme@gmail.com'
      assert.equal(await page.locator('.email').getAttribute('href'),'mailto:'+addr)
      await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}}))
      await page.locator('.copy').click()
      assert.equal(await page.evaluate(()=>window.copied),addr)
      await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}))
      await page.locator('.copy').click()
      assert.equal(await page.evaluate(()=>getSelection().toString()),addr)
      await page.locator('summary').nth(1).click()
      await page.locator('details[open] a').click()
      await page.waitForURL(root+'status/')
      assert.equal(await page.getAttribute('html','lang'),lang)
      assert.ok(await page.locator('#check').isVisible())
    }
    await page.goto(base)
    await sizes('privacy-ru')
    assert.match(await page.locator('main').innerText(),/Expo и служба Apple на iOS или Google на Android/)
    assert.match(await page.locator('main').innerText(),/до 40 наборов цветов и шрифтов/)
    assert.match(await page.locator('main').innerText(),/Зелёный цвет галочки доступен только уже подтверждённым профилям/)
    assert.ok(await page.locator('a[href="https://plimray.com/premium/?lang=ru#withdraw"]').isVisible())
    assert.ok(await page.locator('a[href="https://plimray.com/premium/?lang=ru#cancel"]').isVisible())
    await page.locator('.locale').click()
    await page.waitForURL(base+'en/#privacy')
    assert.equal(await page.getAttribute('html','lang'),'en')
    assert.match(await page.locator('main').innerText(),/Expo and either Apple on iOS or Google on Android/)
    assert.match(await page.locator('main').innerText(),/up to 40 sets of colors and fonts/)
    assert.match(await page.locator('main').innerText(),/Only already verified profiles can change their checkmark to green/)
    assert.ok(await page.locator('a[href="https://plimray.com/premium/?lang=en#withdraw"]').isVisible())
    assert.ok(await page.locator('a[href="https://plimray.com/premium/?lang=en#cancel"]').isVisible())
    await sizes('privacy-en')
    await page.locator('aside [href="#storage"]').click()
    await page.waitForFunction(()=>document.querySelector('.locale').href.endsWith('/#storage'))
    await page.locator('.locale').click()
    await page.waitForURL(base+'#storage')
    await page.setViewportSize({width:320,height:568})
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.locator('summary').click()
    await page.locator('details [href="#terms"]').click()
    await page.locator('.locale').click()
    await page.waitForURL(base+'en/#terms')
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.keyboard.press('Home')
    await page.waitForFunction(()=>document.querySelector('.locale').href.endsWith('/#privacy'))
    await page.locator('.locale').click()
    await page.waitForURL(base+'#privacy')
    assert.equal(await page.getAttribute('html','lang'),'ru')
    await page.getByText('Состояние сервисов',{exact:true}).click()
    await page.waitForURL(base+'status/')
    await sizes('status')
    await page.locator('.more').click()
    await page.waitForURL(base+'open/')
    const launch = page.locator('#launch')
    assert.equal(await launch.getAttribute('href'), null)
    await sizes('lookup')
    await page.locator('#handle').fill('@Ex_001')
    await page.locator('#lookup button').click()
    await launch.waitFor()
    assert.equal(page.url(),base+'open/#@Ex_001')
    assert.equal(await launch.getAttribute('href'),'lumapocket://username/ex_001')
    await page.evaluate(() => {
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText:async text=>{window.linkCopy=text}
      }})
    })
    await page.locator('#qr-copy').click()
    assert.equal(await page.evaluate(()=>window.linkCopy),'https://serhii1staf.github.io/luma-legal/open/#@ex_001')
    assert.equal(await page.locator('#qr-status').textContent(),'Ссылка скопирована')
    assert.equal(await page.locator('#qr-code').evaluate(canvas=>canvas.width>=1024&&canvas.width===canvas.height),true)
    const [file] = await Promise.all([page.waitForEvent('download'),page.locator('#qr-save').click()])
    assert.equal(file.suggestedFilename(),'Plimray-QR.png')
    const bytes = fs.readFileSync(await file.path())
    assert.equal(bytes.subarray(1,4).toString(),'PNG')
    await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new Error('blocked')}})
    await page.locator('#qr-copy').click()
    assert.equal(await page.locator('#qr-address').evaluate(f=>!f.hidden&&f.selectionStart===0&&f.selectionEnd===f.value.length),true)
    assert.equal(await page.locator('#qr-status').textContent(),'Скопируйте выделенный адрес')
    const valid = [
      ['@000','username/000'],['@'+'W'.repeat(30),'username/'+'w'.repeat(30)],
      ['p/123','profile/123'],['p/9007199254740991','profile/9007199254740991']
    ]
    const invalid = ['p/0','p/-1','p/0123','p/1.0','p/9007199254740992','@aa','@abc/foo',
      '@abc?x','@привет','@'+'a'.repeat(31),'%40abc','@abc%2Fdef','@abc#foo','@abc%0A',
      'https://example.org','javascript:alert(1)','lumapocket://profile/123','']
    async function change(fragment) {
      await page.evaluate(value => new Promise(resolve => {
        window.addEventListener('hashchange', () => resolve(), {once:true})
        location.hash = value
      }),fragment)
    }
    for (const [fragment,target] of valid) {
      await change(fragment)
      assert.equal(await launch.getAttribute('href'),'lumapocket://'+target)
      assert.equal(await page.locator('#qr-address').inputValue(),'https://serhii1staf.github.io/luma-legal/open/#'+fragment.toLowerCase())
      assert.equal(await page.locator('#qr-status').textContent(),'')
      if (fragment.length===31) await sizes('profile')
    }
    for (const fragment of invalid) {
      await change(fragment)
      assert.equal(await launch.getAttribute('href'),null,fragment)
      assert.ok(await launch.isHidden())
      assert.ok(await page.locator('#qr-code').isHidden())
      assert.equal(await page.locator('#qr-address').inputValue(),'')
    }
    assert.equal(healthRequests.length,0)
    // Exercise a fresh document as well as same-page fragment changes.
    await page.goto(base)
    await page.goto(base+'open/#@Secret_1')
    await launch.waitFor()
    assert.equal(await launch.getAttribute('href'),'lumapocket://username/secret_1')
    await page.locator('.more').click()
    await page.waitForURL(base+'status/')
    assert.ok(requests.every(url=>!url.includes('#')&&!url.includes('?')&&!url.toLowerCase().includes('secret')))
    assert.equal(healthRequests.length,0)
    await page.goto(base+'open/?demo=1#@Example')
    await launch.waitFor()
    assert.equal(page.url(),base+'open/#@Example')
    assert.equal(await launch.getAttribute('href'),'lumapocket://username/example')
    await page.goto(base+'status/')
    const frame = await page.context().newPage()
    await frame.setContent('<iframe src="'+base+'open/#@Example"></iframe><iframe src="'+base+'status/"></iframe>')
    const embedded=frame.frameLocator('iframe')
    assert.equal(await embedded.first().locator('#launch').getAttribute('href'),null)
    assert.ok(await embedded.first().locator('#lookup').isHidden())
    assert.ok(await embedded.last().locator('#health').isHidden())
    await frame.close()
    for (mode of ['ok','wrong','invalid','http','denied','offline','timeout','ok']) {
      const before = healthRequests.length
      const check = page.locator('#check')
      await check.click()
      if (mode==='timeout') {
        assert.ok(await check.isDisabled())
        await check.evaluate(node => node.click())
      }
      await page.locator(mode==='ok'?'[data-state="ok"]':'[data-state="error"]').waitFor({timeout:11000})
      if (mode==='timeout') {
        assert.match(await page.locator('#state').innerText(), /8 секунд/)
        await pending.abort().catch(()=>{})
      }
      assert.ok(await check.isEnabled())
      assert.equal(healthRequests.length, before+1)
      assert.deepEqual(await page.evaluate(()=>window.checkOptions),
        {method:'GET',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'})
      const req = healthRequests.at(-1)
      assert.equal(req.method(),'GET')
      const headers = await req.allHeaders()
      assert.equal(headers.origin,origin)
      for (const name of ['authorization','cookie','referer']) assert.equal(headers[name],undefined)
    }
    await page.goto(base+'en/status/')
    await page.locator('#check').click()
    await page.locator('[data-state="ok"]').waitFor()
    assert.equal(await page.locator('#state').innerText(),'Server available')
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
    assert.equal(await page.locator('#health').getAttribute('data-state'),'idle')
    assert.equal(await page.locator('#detail').innerText(),'No check has run yet.')
    assert.deepEqual(await page.evaluate(()=>[localStorage.length, sessionStorage.length, document.cookie]),[0,0,''])
    assert.deepEqual(errors,[])
    console.log(engine+' passed. 4 sizes, 4 profile links, '+invalid.length+' invalid links, 9 server checks, 2 support pages.')
  } finally { await browser.close() }
}

server.listen(0,'127.0.0.1',async () => {
  try {
    const origin = 'http://127.0.0.1:'+server.address().port
    const results = await Promise.allSettled(['chromium','webkit','firefox'].map(engine => run(engine,origin)))
    for (const result of results) if (result.status==='rejected') {
      process.exitCode = 1
      console.error(result.reason)
    }
  } finally { server.close() }
})
