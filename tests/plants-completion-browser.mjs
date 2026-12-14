// Built Web with synthetic HTTP responses. No real accounts or database writes.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, join, extname, sep } from 'node:path'
import { createRequire } from 'node:module'

if (!process.env.BROWSER_TEST_MODULES) throw new Error('Set BROWSER_TEST_MODULES to the existing bundled runtime.')
const require = createRequire(join(process.env.BROWSER_TEST_MODULES, 'package.json'))
const { chromium } = require('playwright')
const directMode=process.env.PLANT_TEST_DIRECT==='1'
const categories=['Ensayo','Árboles','Plantas con flor','Ornamentales','Arbustos','Cactus y suculentas','Palmeras','Plantas de interior','Frutales','Aromáticas y medicinales','Enredaderas y trepadoras'].map((name,index)=>({id:index+1,name,description:'',is_active:true,created_at:'2026-10-17T12:00:00Z',updated_at:'2026-10-17T12:00:00Z'}))
const timestamp = '2026-10-17T12:00:00Z'
const fields = () => ({ approved_name: '', presentation: '', category_id: null, internal_code: '', scientific_name: '', description: '', barcode: '' })
const draft = id => ({ id, original_name: `Planta de ensayo ${id}`, fields: fields(), status: 'DRAFT', revision: 1, product_id: null, has_image: false, updated_by: 1, updated_at: timestamp, source_evidence: null })
const drafts = []
const writes = [], failures = []
const details={id:1,presentation_id:null,presentation:null,maximum_height_cm:null,special_care:'',light_type:'',watering_advice:'',recommended_climate:'',availability:'UNKNOWN'};
let failCataloging = false; let revision=3, ready=false
const product = { id: 1, common_name: 'Producto de ensayo · Maceta', internal_code: 'ENS-001', barcode: null, scientific_name: null, description: '', category_id: 1,
  price_cents: 0, wholesale_price_cents: null, minimum_stock: '0.000', unit: 'pieza', watering_advice: '', light_type: '', recommended_climate: '', is_active: false,
  created_at: timestamp, updated_at: timestamp, image: null, effective_price_cents: 0, active_promotion: null }
const json = (res, value, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)) }
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost'), path = url.pathname
    if (path.startsWith('/api/')) {
      const chunks = []; for await (const chunk of req) chunks.push(chunk)
      const bytes = Buffer.concat(chunks), body = bytes.length && req.headers['content-type']?.includes('json') ? JSON.parse(bytes) : {}
      if (req.method !== 'GET' && path !== '/api/v1/auth/login') writes.push({ path, body })
      if(path==='/api/v1/plants/history')return json(res,{items:[],next_before_id:null});
      if(path==='/api/v1/inventory/permissions')return json(res,{schema_version:1,branch_id:1,permissions:{can_apply_count:directMode,can_record_count:false,can_receive:false,can_approve_counts:false}});
      if (path === '/api/v1/auth/login') return json(res, { token_type: 'Bearer', access_token: 'm'.repeat(43), expires_in: 3600 })
      if (path === '/api/v1/auth/logout') return json(res, { logged_out: true })
      if (path === '/api/v1/auth/me') return json(res, { schema_version: 1,
        user: { id: 1, email: 'manager@example.invalid', full_name: 'Gerente de ensayo' }, access_state: 'ACTIVE',
        role: { id: 4, name: 'MANAGER', display_name: 'Gerente' }, branch: { id: 1, code: 'ENSAYO', name: 'Sucursal de ensayo', is_active: true },
        capabilities: ['MANAGE_PRODUCTS', 'MANAGE_PRICES', 'PUBLISH_CATALOGING'] })
      if(path==='/api/v1/plants/presentations')return json(res,{schema_version:1,items:[{id:1,label:'Bolsa B2',uses_count:0},{id:2,label:'Bolsa B02',uses_count:0}]});
      if(path==='/api/v1/plants/details')return json(res,{schema_version:1,items:[details]});
      if(path==='/api/v1/products/1'&&req.method==='PATCH') {assert.equal(req.headers['if-match'],'"'+revision+'"');Object.assign(details,Object.fromEntries(Object.entries(body).filter(([k])=>Object.hasOwn(details,k))));Object.assign(product,Object.fromEntries(Object.entries(body).filter(([k])=>Object.hasOwn(product,k))));revision++;return json(res,{id:1,revision});}
      if (path === '/api/v1/products/1/edit-version') return json(res,{id:1,revision});
      if (path === '/api/v1/products/1/catalog-photo') { assert.equal(req.headers['if-match'], '\"'+revision+'\"');revision++;return json(res,{id:1,revision}); }
      if (path === '/api/v1/plants/confirm') {
        if(body.target==='draft'){
          const d=drafts.find(d=>d.id===body.id);assert.equal(body.revision,d.revision);Object.assign(d.fields,body.fields);d.revision++;d.status='PREPARED';d.product_id=2;
          d.publication={branch_id:1,price_cents:body.price_cents,initial_quantity:body.initial_quantity??0,ready:directMode,needs_initial_count:!directMode};
          return json(res,d);
        }
        if(body.revision!==revision) return json(res,{error:'CATALOGING_INPUT_INVALID'},400);
        Object.assign(details,Object.fromEntries(Object.entries(body.fields).filter(([k])=>Object.hasOwn(details,k))));Object.assign(product,Object.fromEntries(Object.entries(body.fields).filter(([k])=>Object.hasOwn(product,k))),{price_cents:body.price_cents});revision++;ready=true;
        return json(res,{id:1,revision,ready:true});
      }
      if (path === '/api/v1/categories') return json(res, { items: categories, next_after_id: null })
      if (path === '/api/v1/products') return json(res, { items: [product], next_after_id: null })
      if (path.startsWith('/api/v1/reports/')) return json(res, { items: [] })
      if (path === '/api/v1/products/1/preparation') return json(res, { schema_version: 1, product_id: 1, branch_id: 1, commercial_state: ready?'READY':'PENDING', ready,
        price_confirmed: ready, initial_count_confirmed: true, activated: ready, legacy_compatibility: false, reasons: ready?[]:['PRICE_PENDING','ACTIVATION_PENDING'] })
      if (path === '/api/v1/cataloging' && req.method === 'POST') {
        const created = { ...draft(drafts.length + 1), original_name: body.original_name, fields: body.fields }
        drafts.push(created); return json(res, created, 201)
      }
      if (path === '/api/v1/cataloging') {
        if (failCataloging) return json(res, { error: 'SERVICE_UNAVAILABLE' }, 503)
        const after = Number(url.searchParams.get('after_id') || 0), items = drafts.filter(d => d.id > after).slice(0, 100)
        return json(res, { items, next_after_id: drafts.some(d => d.id > items.at(-1)?.id) ? items.at(-1).id : null })
      }
      const match = /^\/api\/v1\/cataloging\/(\d+)$/.exec(path)
      if (match) {const d=drafts.find(d => d.id === Number(match[1]));if(req.method==='PATCH'){Object.assign(d.fields,body.fields);d.revision++;}return json(res,d)}
      failures.push(`Unexpected request: ${req.method} ${path}`); return json(res, { error: 'NOT_FOUND' }, 404)
    }
    const file = extname(path) ? resolve('dist', '.' + path) : resolve('dist/index.html')
    if (!file.startsWith(resolve('dist') + sep)) return res.end()
    res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] ?? 'application/octet-stream' })
    res.end(await readFile(file))
  } catch (error) { failures.push(String(error)); json(res, { error: 'FIXTURE_ERROR' }, 500) }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
let browser, page
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
  page.on('pageerror', error => failures.push(String(error)))
  await page.goto(origin + '/login?returnTo=/admin')
  await page.getByLabel('Correo electrónico').fill('manager@example.invalid')
  await page.getByLabel('Contraseña', { exact: true }).fill('Synthetic-only-password')
  await page.getByRole('button', { name: /Iniciar sesión/i }).click()

  for(const withPhoto of [false,true]) {
    await page.getByRole('button',{name:'Abrir ficha de Producto de ensayo · Maceta',exact:true}).click();
    await page.getByLabel('Nombre',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Continuar a fotografía'}).click();
    await page.getByRole('group',{name:'Exposición solar',exact:true}).getByRole('radio',{name:'Sombra',exact:true}).check();
    await page.getByRole('group',{name:'Riego orientativo',exact:true}).getByRole('radio',{name:'Cada 7 días',exact:true}).check();
    await page.getByRole('group',{name:'Ambiente recomendado',exact:true}).getByRole('radio',{name:'Templado',exact:true}).check();
    await page.getByLabel('Altura máxima estimada de la especie (cm)').fill('125.5');
    await page.getByLabel('Cuidados especiales',{exact:true}).fill('No encharcar');
    if(!withPhoto){await mkdir('artifacts/plants-details',{recursive:true});await page.screenshot({path:'artifacts/plants-details/form-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'artifacts/plants-details/form-mobile.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'No horizontal overflow on mobile');await page.setViewportSize({width:1366,height:900});}
    if(withPhoto) await page.locator('input[type=file]').first().setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64')});
    await page.getByRole('button',{name:'Continuar a precio'}).click();
    await page.getByLabel('Precio de venta (MXN)').fill('150');
    await page.getByRole('button',{name:'Confirmar y publicar',exact:true}).click();
    await page.getByText('Planta lista para vender',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Volver a Plantas',exact:true}).last().click();
    await page.getByRole('button',{name:'Abrir ficha de Producto de ensayo · Maceta',exact:true}).waitFor();
    assert.equal(await page.getByRole('alertdialog').count(),0,'Saved fields must not trigger discard dialog');
    if(!withPhoto){
      await page.getByRole('button',{name:'Abrir ficha de Producto de ensayo · Maceta',exact:true}).click();
      await page.getByRole('group',{name:'Exposición solar',exact:true}).getByRole('radio',{name:'Sol parcial',exact:true}).check();
      await page.getByLabel('Precio de venta · MXN',{exact:true}).fill('175.50');
      await page.getByRole('button',{name:'Guardar ficha',exact:true}).click();
      await page.getByText('Ficha guardada correctamente.',{exact:true}).waitFor();
      assert.equal(product.price_cents,17550);assert.equal(details.light_type,'Sol parcial');
      await page.getByRole('button',{name:/Volver a Plantas/}).first().click();
      assert.equal(await page.getByRole('alertdialog').count(),0);
    }

    await page.getByRole('button',{name:'Por completar',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('.plant-card').length===0);
    ready=false; product.price_cents=0; revision++;
    await page.goto(origin+'/login?returnTo=/admin');
    await page.getByLabel('Correo electrónico').fill('manager@example.invalid');
    await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic-only-password');
    await page.getByRole('button',{name:/Iniciar sesión/i}).click();
    await page.getByRole('button',{name:'Abrir ficha de Producto de ensayo · Maceta',exact:true}).waitFor();
  }
  await page.getByRole('button',{name:'+ Nueva planta',exact:true}).click();
  await page.getByLabel('Nombre comercial o común *',{exact:true}).fill('Planta nueva sintética');
  await page.getByLabel('Categoría *',{exact:true}).selectOption('3');
  await page.getByRole('button',{name:/Continuar a cuidados/}).click();
  await page.getByRole('button',{name:'Identificar',exact:false}).first().click();
  assert.equal(await page.getByLabel('Categoría *',{exact:true}).inputValue(),'3');
  await page.getByRole('button',{name:/Continuar a cuidados/}).click();
  await page.getByLabel('Presentación comercial',{exact:true}).fill('Bolsa B2');
  await page.getByRole('group',{name:'Exposición solar',exact:true}).getByRole('radio',{name:'Luz indirecta',exact:true}).check();
  await page.getByRole('group',{name:'Riego orientativo',exact:true}).getByRole('radio',{name:'Otro / Personalizado',exact:true}).check();
  await page.getByLabel('Riego orientativo personalizado',{exact:true}).fill('Revisar el sustrato');
  await page.getByRole('button',{name:'✕ Guardar y salir',exact:true}).click();
  await page.getByRole('button',{name:'Completar planta Planta nueva sintética',exact:true}).click();
  await page.getByRole('button',{name:/Continuar a cuidados/}).click();
  assert.equal(await page.getByLabel('Presentación comercial',{exact:true}).inputValue(),'Bolsa B2');
  assert.equal(await page.getByRole('group',{name:'Exposición solar',exact:true}).getByRole('radio',{name:'Luz indirecta',exact:true}).isChecked(),true);
  assert.equal(await page.getByLabel('Riego orientativo personalizado',{exact:true}).inputValue(),'Revisar el sustrato');
  await page.getByRole('button',{name:'Continuar al Paso 3 →',exact:true}).click();
  await page.getByRole('region',{name:'Resumen de la planta'}).waitFor();
  await mkdir('artifacts/plants-polish',{recursive:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'artifacts/plants-polish/draft-step3-mobile.png',fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Step 3 has no horizontal overflow');
  await page.setViewportSize({width:1366,height:900});
  await page.getByRole('button',{name:'← Volver al Paso 2',exact:true}).click();
  assert.equal(await page.getByLabel('Riego orientativo personalizado',{exact:true}).inputValue(),'Revisar el sustrato');
  await page.getByRole('button',{name:'Continuar al Paso 3 →',exact:true}).click();
  const submit=page.getByRole('button',{name:directMode?'Guardar y habilitar':'Confirmar y publicar',exact:true});
  if(directMode){
    await submit.click();
    assert.equal(writes.filter(w=>w.path==='/api/v1/plants/confirm'&&w.body.target==='draft').length,0,'Missing price and quantity never publish');
    await page.getByLabel('Precio de venta ($ MXN)',{exact:true}).fill('120.50');
    await page.getByLabel('Cantidad inicial en esta sucursal',{exact:true}).fill('-1');
    await submit.click();
    assert.equal(writes.filter(w=>w.path==='/api/v1/plants/confirm'&&w.body.target==='draft').length,0,'Invalid quantity never publishes');
    await page.getByLabel('Cantidad inicial en esta sucursal',{exact:true}).fill('0');
  }
  await submit.dblclick();
  await page.getByText(directMode?'Planta lista para venta':'Ficha publicada',{exact:true}).waitFor();
  assert.equal(failures.length,0,failures.join('\n'));
  const confirmations=writes.filter(w=>w.path==='/api/v1/plants/confirm');
  assert.equal(confirmations.filter(w=>w.body.target==='draft').length,1,'Repeated click cannot duplicate publication or initial quantity');
  assert.equal(confirmations.find(w=>w.body.target==='draft').body.fields.presentation_id,1);
  assert.equal(confirmations.find(w=>w.body.target==='draft').body.fields.category_id,3);
  assert.equal(confirmations.filter(w=>w.body.target==='product').length,2);
  assert.ok(confirmations.filter(w=>w.body.target==='product').every(w=>w.body.fields.maximum_height_cm===125.5&&w.body.fields.light_type==='Sombra'));
  await mkdir('artifacts/plants-details',{recursive:true});await page.screenshot({path:'artifacts/plants-details/desktop.png',fullPage:true});
  assert.equal(writes.some(w=>w.path.includes('/inventory/')),false);
  console.log('PASS: open pending product, confirm with current revision with/without photo, leave without discard, leave pending list. Synthetic local HTTP only.');
} catch(error){console.log(JSON.stringify(writes.filter(w=>w.path==='/api/v1/products/1')));console.log((await page?.locator('body').innerText())?.slice(-5000));throw error;} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
