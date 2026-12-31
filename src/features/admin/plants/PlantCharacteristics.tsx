import { useEffect, useId, useState } from 'react'
import { backendHttp } from '../../../lib/backend-http'
import { CareIcon } from './PlantWizardParts'
export interface PlantExtras {
 presentation_id?: number | null; presentation?: string | null; maximum_height_cm?: number | null
 special_care?: string; light_type?: string; watering_advice?: string; recommended_climate?: string
}
export function parsePlantExtras(value: unknown): PlantExtras {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Características incompatibles')
 const row=value as Record<string,unknown>,out:PlantExtras={}
 for(const key of ['presentation_id','maximum_height_cm','presentation','special_care','light_type','watering_advice','recommended_climate'] as const){const v=row[key];if(v===undefined)continue
 if(key==='presentation_id'||key==='maximum_height_cm'){if(v!==null&&(typeof v!=='number'||!Number.isFinite(v)||v<=0||key==='presentation_id'&&!Number.isInteger(v)))throw new Error('Características incompatibles');Object.assign(out,{[key]:v})}
 else{if(v!==null&&typeof v!=='string'||v===null&&key!=='presentation')throw new Error('Características incompatibles');Object.assign(out,{[key]:v})}}
 return out
}
export const sunOptions=['Sol directo','Sol parcial','Luz indirecta','Sombra']
export const waterOptions=['Diario','Cada 3 días','Cada 7 días','Cada 15 días','Cada 30 días']
export const climateOptions=['Seco / Árido','Cálido','Templado','Húmedo / Tropical','Interior protegido']
export function CharacteristicChoice({label,value,options,onChange}:{label:string;value:string;options:string[];onChange:(v:string)=>void}) {
 const id=useId();const [customMode,setCustomMode]=useState(false);const custom=customMode||value!==''&&!options.includes(value)
 const kind=label==='Exposición solar'?'sun':label==='Riego orientativo'?'water':'climate'
 return <fieldset className="plant-choice-group"><legend><CareIcon kind={kind} />{label}</legend>
 <div className="plant-choice-options">{['',...options,'custom'].map(option=><label key={option} className="plant-choice">
 <input type="radio" name={id} value={option} checked={option==='custom'?custom:!custom&&value===option}
 onChange={()=>{setCustomMode(option==='custom');onChange(option==='custom'?'':option)}} />
 <span>{option===''?'Sin dato':option==='custom'?'Otro / Personalizado':option}</span></label>)}</div>
 {custom&&<label className="plant-custom-value">{label} personalizado<input id={`${id}-custom`} maxLength={label==='Riego orientativo'?2000:160} value={value} onChange={e=>onChange(e.target.value)} /></label>}</fieldset>
}
export function PlantCharacteristics({value,onChange}:{value:PlantExtras;onChange:(v:PlantExtras)=>void}) {
 const [options,setOptions]=useState<{id:number;label:string}[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const id=useId()
 useEffect(()=>{let active=true;backendHttp('plants/presentations').then(r=>{if(r.schema_version!==1||!Array.isArray(r.items))throw new Error('Respuesta incompatible');if(active)setOptions(r.items.map((x:unknown)=>{const p=x as Record<string,unknown>;if(!Number.isInteger(p.id)||typeof p.label!=='string')throw new Error('Respuesta incompatible');return {id:Number(p.id),label:p.label}}))}).catch(()=>{if(active)setError('No se pudieron consultar las presentaciones. Vuelve a abrir la ficha para reintentar.')});return()=>{active=false}},[])
 const set=(v:PlantExtras)=>onChange({...value,...v})
 const create=async()=>{setBusy(true);setError('');try{const r=await backendHttp('plants/presentations','POST',{label:value.presentation});const p=r.item as {id:number;label:string};if(!Number.isInteger(p.id)||typeof p.label!=='string')throw new Error();setOptions(old=>[...old.filter(option=>option.id!==p.id),p]);set({presentation:p.label,presentation_id:p.id})}catch{setError('No se confirmó la nueva presentación. Revisa la lista antes de repetir.')}finally{setBusy(false)}}
 return <div className="plant-characteristics">
 <div className="plant-presentation-field"><label htmlFor={`${id}-presentation`}>Presentación comercial</label><input id={`${id}-presentation`} list={id} maxLength={120} value={value.presentation??''} onChange={e=>{const p=options.find(p=>p.label.toLocaleLowerCase()===e.target.value.trim().toLocaleLowerCase());set({presentation:e.target.value,presentation_id:p?.id??null})}} placeholder="Buscar código o descripción" /><datalist id={id}>{options.map(p=><option key={p.id} value={p.label} />)}</datalist><small>Elige una opción de la lista para conservar su identificador.</small></div>
 {!!value.presentation?.trim()&&!value.presentation_id&&<button type="button" disabled={busy} onClick={()=>void create()}>{busy?'Guardando…':'Registrar esta presentación'}</button>}
 {error&&<p role="alert">{error}</p>}
 <CharacteristicChoice label="Exposición solar" value={value.light_type??''} options={sunOptions} onChange={v=>set({light_type:v})} />
 <CharacteristicChoice label="Riego orientativo" value={value.watering_advice??''} options={waterOptions} onChange={v=>set({watering_advice:v})} />
 <small>La frecuencia depende de la planta, el sustrato y las condiciones del vivero.</small>
 <CharacteristicChoice label="Ambiente recomendado" value={value.recommended_climate??''} options={climateOptions} onChange={v=>set({recommended_climate:v})} />
 <div className="plant-care-details"><div className="form-group"><label htmlFor={`${id}-height`}>Altura máxima estimada de la especie (cm)</label><input id={`${id}-height`} aria-describedby={`${id}-height-hint`} type="number" min="0.01" max="99999999.99" step="0.01" value={value.maximum_height_cm??''} onChange={e=>set({maximum_height_cm:e.target.value===''?null:Number(e.target.value)})} /><small id={`${id}-height-hint`}>Distinta del tamaño comercial del envase.</small></div>
 <div className="form-group"><label htmlFor={`${id}-care`}>Cuidados especiales</label><textarea id={`${id}-care`} rows={2} maxLength={2000} value={value.special_care??''} onChange={e=>set({special_care:e.target.value})} /></div>
 </div></div>
}
