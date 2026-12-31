import { describe,it,expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CatalogProductCard } from '../../public-catalog/CatalogProductCard'
import type { PublicCatalogProduct } from '../../public-catalog/catalog-types'
import { CharacteristicChoice, parsePlantExtras, waterOptions } from './PlantCharacteristics'
import { PlantWizardProgress, PlantWizardSummary } from './PlantWizardParts'
import { initialWizardForm } from './cataloging-wizard-model'
import { emptyCatalogingFields } from './cataloging-service'
const plant:PublicCatalogProduct={id:'1',name:'Planta sintética · Bolsa B2',scientificName:null,description:'',category:{id:'1',name:'Pruebas'},price:{amountCents:100,originalAmountCents:null,discountPercent:null,currency:'MXN',unit:'pieza'},care:{wateringAdvice:'',lightType:'',recommendedClimate:''},image:null,activePromotion:null,publicationStatus:'LISTED'}
describe('plant details preserve data boundaries and public availability',()=>{
 it('keeps historical care text editable instead of replacing it with a suggested frequency',()=>{
  const html=renderToStaticMarkup(<CharacteristicChoice label="Riego orientativo" value="Comprobar el sustrato" options={waterOptions} onChange={()=>{}} />)
  expect(html).toContain('<legend>');expect(html).toContain('Riego orientativo personalizado')
  expect(html).toContain('value="Comprobar el sustrato"');expect(html).toMatch(/<input(?=[^>]*value="custom")(?=[^>]*checked="")[^>]*>/)
 })
 it('offers only previous steps and keeps the preview informational',()=>{
  const progress=renderToStaticMarkup(<PlantWizardProgress step={2} onBack={()=>{}} />)
  expect(progress).toContain('aria-current="step"');expect(progress).toContain('disabled=""')
  const preview=renderToStaticMarkup(<PlantWizardSummary name="Planta sintética" category="Ornamentales" presentation="Bolsa B02" care={['Sombra']} />)
  expect(preview).toContain('Bolsa B02');expect(preview).toContain('Ornamentales');expect(preview).not.toContain('disponible');expect(preview).not.toContain('descuento')
 })
 it('keeps attributes but never forwards stock quantity or publication metadata in draft fields',()=>{
  const form=initialWizardForm({...emptyCatalogingFields(),initial_quantity:8,suggested_price_cents:500,maximum_height_cm:25,light_type:'Texto histórico'},'Original')
  expect(form).not.toHaveProperty('initial_quantity');expect(form).not.toHaveProperty('suggested_price_cents');expect(form.light_type).toBe('Texto histórico');expect(form.maximum_height_cm).toBe(25)
  expect(parsePlantExtras({id:1,availability:'UNAVAILABLE',special_care:'Histórico'})).toEqual({special_care:'Histórico'})
 })
 it('rejects incompatible metadata instead of inventing missing measurements',()=>{
  expect(()=>parsePlantExtras({maximum_height_cm:-1})).toThrow();expect(()=>parsePlantExtras({presentation_id:1.5})).toThrow();expect(parsePlantExtras({maximum_height_cm:null})).toEqual({maximum_height_cm:null})
 })
 it('disables add only for known zero balances and omits empty botany',()=>{
  const html=renderToStaticMarkup(<CatalogProductCard product={{...plant,plantDetails:{presentation:'Bolsa B2',maximum_height_cm:null,special_care:'',availability:'UNAVAILABLE'}}} onAdd={()=>{}} />)
  expect(html).toContain('disabled=""');expect(html).toContain('Sin existencias');expect(html).toContain('Bolsa B2');expect(html).not.toContain('Altura máxima');expect(html).not.toContain('Riego orientativo')
  expect(renderToStaticMarkup(<CatalogProductCard product={{...plant,plantDetails:{presentation:null,maximum_height_cm:null,special_care:'',availability:'UNKNOWN'}}} onAdd={()=>{}} />)).not.toContain('disabled=""')
 })
})
