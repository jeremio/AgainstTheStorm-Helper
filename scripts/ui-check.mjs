// Scenario d'interface joue dans Chrome par le protocole DevTools (WebSocket natif de
// Node, sans Playwright) : chargement, biome, 3 especes, filtre des batiments exclusifs,
// calcul. Affiche un bilan JSON et les erreurs de la console.
//
// Usage : node scripts/ui-check.mjs <port de debogage de Chrome> <url du site>
// Voir scripts/README.md.
import process from 'node:process'

const [port, url] = process.argv.slice(2)
if (!port || !url)
  throw new Error('usage : node scripts/ui-check.mjs <port de debogage de Chrome> <url du site>')

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = targets.find(target => target.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }))

let lastId = 0
const pending = new Map()
const consoleErrors = []

ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id) {
    pending.get(message.id)?.(message)
    return
  }
  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails
    consoleErrors.push(`EXCEPTION ${(details.exception?.description ?? details.text).split('\n')[0]}`)
  }
  if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
    const text = message.params.args.map(arg => arg.value ?? arg.description).join(' ')
    consoleErrors.push(`${message.params.type} ${text.slice(0, 200)}`)
  }
})

function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++lastId
    pending.set(id, resolve)
    ws.send(JSON.stringify({ id, method, params }))
  })
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Execute le corps de fonction `body` dans la page et renvoie sa valeur.
async function evaluate(body) {
  const response = await send('Runtime.evaluate', {
    expression: `(async () => { ${body} })()`,
    awaitPromise: true,
    returnByValue: true,
  })
  return response.result.result?.value ?? response.result.exceptionDetails?.exception?.description
}

const buildingNames = `[...document.querySelectorAll('.buildings-list label')].map(l => l.textContent.trim())`
const clickSpecies = name => evaluate(`[...document.querySelectorAll('.species-item')].find(d => d.textContent.includes('${name}')).click()`)

await send('Runtime.enable')
await send('Page.enable')
await send('Page.navigate', { url })
await wait(4000)

const report = {}
report.statut = await evaluate(`return document.querySelector('.data-status')?.textContent.trim()`)
report.nbBiomes = await evaluate(`return document.querySelectorAll('#biome-select option').length`)
report.brasserieSansHumains = await evaluate(`return ${buildingNames}.includes('Brewery')`)
report.nbBatimentsSansEspece = await evaluate(`return ${buildingNames}.length`)

// Premier biome, puis Humans, Beavers et Lizards
await evaluate(`const s = document.querySelector('#biome-select'); s.value = s.options[1].value; s.dispatchEvent(new Event('change'))`)
for (const name of ['Humans', 'Beavers', 'Lizards'])
  await clickSpecies(name)
await wait(300)
report.compteur = await evaluate(`return document.querySelector('.species-counter').textContent.trim()`)
report.brasserieAvecHumains = await evaluate(`return ${buildingNames}.includes('Brewery')`)

// Brasserie cochee, puis Humans retire : elle doit etre decochee et masquee
await evaluate(`document.querySelector('#building-brewery').click()`)
await wait(200)
await clickSpecies('Humans')
await wait(300)
report.brasserieApresRetrait = await evaluate(`return ${buildingNames}.includes('Brewery')`)
await clickSpecies('Humans')
await wait(300)
report.brasserieCocheeApresRetour = await evaluate(`return document.querySelector('#building-brewery')?.checked`)

// Calcul
report.boutonActif = await evaluate(`return !document.querySelector('.calculate-btn').disabled`)
await evaluate(`document.querySelector('.calculate-btn').click()`)
await wait(800)
report.nbRecommandations = await evaluate(`return document.querySelectorAll('.recommendation').length`)
report.premiere = await evaluate(`
  const r = document.querySelector('.recommendation')
  return r && [
    r.querySelector('h3').textContent.trim().replace(/\\s+/g, ' '),
    r.querySelector('.score').textContent.trim(),
    r.querySelectorAll('li').length + ' raisons',
  ].join(' | ')`)

// Clic direct sur la case a cocher d'une espece (et non sur son bloc) : une seule
// bascule attendue, 3/3 -> 2/3. Sensible au mode d'ecoute des evenements de Vapor.
await evaluate(`[...document.querySelectorAll('.species-item')].find(d => d.textContent.includes('Beavers')).querySelector('input').click()`)
await wait(300)
report.compteurApresClicCase = await evaluate(`return document.querySelector('.species-counter').textContent.trim()`)
report.casesCocheesApresClicCase = await evaluate(`return document.querySelectorAll('.species-item input:checked').length`)

// Quatrieme espece refusee : la case ne doit pas rester cochee a l'ecran.
await evaluate(`[...document.querySelectorAll('.species-item')].find(d => d.textContent.includes('Beavers')).querySelector('input').click()`)
await wait(300)
await evaluate(`[...document.querySelectorAll('.species-item')].find(d => d.textContent.includes('Foxes')).querySelector('input').click()`)
await wait(300)
report.compteurQuatriemeEspece = await evaluate(`return document.querySelector('.species-counter').textContent.trim()`)
report.caseQuatriemeCochee = await evaluate(`return [...document.querySelectorAll('.species-item')].find(d => d.textContent.includes('Foxes')).querySelector('input').checked`)
report.casesCocheesQuatriemeEspece = await evaluate(`return document.querySelectorAll('.species-item input:checked').length`)

console.warn(JSON.stringify(report, null, 1))
console.warn(consoleErrors.length ? consoleErrors.join('\n') : 'aucune erreur console')
ws.close()
