import { useState } from 'react'
import imageFallback from '../../assets/isotipo-flor.svg'
import { resolvePublicCatalogImageUrl } from './catalog-image'
import type { PublicCatalogProduct } from './catalog-types'

const wholeNumberFormatter = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 })

export function formatPriceCents(amountCents: number): string {
  const sign = amountCents < 0 ? '-' : ''
  const absoluteCents = Math.abs(amountCents)
  const whole = Math.floor(absoluteCents / 100)
  const cents = absoluteCents % 100
  return `${sign}$${wholeNumberFormatter.format(whole)}.${String(cents).padStart(2, '0')}`
}

export function CatalogProductCard({ product, onAdd }: { product: PublicCatalogProduct; onAdd: (product: PublicCatalogProduct) => void }) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)
  const resolvedImageUrl = resolvePublicCatalogImageUrl(product.image)
  const catalogImageUrl = resolvedImageUrl === failedImageUrl ? null : resolvedImageUrl
  const imageSource = catalogImageUrl ?? imageFallback
  const imageAlt = catalogImageUrl ? product.image?.altText ?? product.name : ''
  const availability = product.plantDetails?.availability
  const soldOut = availability === 'UNAVAILABLE'
  const hasDiscount = product.activePromotion !== null || (product.price.discountPercent !== null && product.price.discountPercent > 0)
  const showOriginalPrice = hasDiscount && product.price.originalAmountCents !== null && product.price.originalAmountCents > product.price.amountCents

  return (
    <article className="plant-card">
      <div className={`plant-image-container ${catalogImageUrl ? '' : 'plant-image-fallback'}`}>
        <img src={imageSource} alt={imageAlt} loading="lazy" onError={() => catalogImageUrl && setFailedImageUrl(catalogImageUrl)} />
        {hasDiscount && <span className="plant-tag">
          {product.price.discountPercent ? `−${product.price.discountPercent}%` : 'Oferta'}
        </span>}
      </div>
      <div className="plant-info">
        <span className="plant-category">{product.category.name}</span>
        <h3 className="plant-title">{product.plantDetails?.presentation&&product.name.endsWith(' · '+product.plantDetails.presentation)?product.name.slice(0,-(' · '+product.plantDetails.presentation).length):product.name}</h3>
        {product.plantDetails?.presentation&&<p className="plant-presentation">{product.plantDetails.presentation}</p>}
        {product.activePromotion && <p className="plant-offer">{product.activePromotion.name}</p>}
        {(product.scientificName || product.description || product.care.lightType ||
          product.care.wateringAdvice || product.care.recommendedClimate ||
          product.plantDetails?.special_care || product.plantDetails?.maximum_height_cm != null) && (
          <details className="plant-care">
            <summary>Ver detalles</summary>
            {product.scientificName && <i>{product.scientificName}</i>}
            {product.description && <p>{product.description}</p>}
            {product.care.lightType && <p>Luz · {product.care.lightType}</p>}
            {product.care.wateringAdvice && <p>Riego orientativo · {product.care.wateringAdvice}</p>}
            {product.care.recommendedClimate && <p>Clima · {product.care.recommendedClimate}</p>}
            {product.plantDetails?.special_care && <p>{product.plantDetails.special_care}</p>}
            {product.plantDetails?.maximum_height_cm != null && <p>Altura máxima estimada · {product.plantDetails.maximum_height_cm} cm</p>}
          </details>
        )}
        <p className="plant-availability">{soldOut ? 'Agotada' : availability === 'AVAILABLE_IN_BRANCH'
          ? 'Disponible en sucursal' : 'Disponibilidad por confirmar'}</p>
        <div className="plant-purchase">
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {showOriginalPrice && (
              <span style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {formatPriceCents(product.price.originalAmountCents!)}
              </span>
            )}
            <span className="plant-price">
              {formatPriceCents(product.price.amountCents)}{' '}
              <small>{product.price.currency} / {product.price.unit}</small>
            </span>
          </div>
          <button type="button" className="add-to-cart-btn" disabled={soldOut} onClick={() => onAdd(product)}>
            {soldOut?'Sin existencias':'Agregar'}
          </button>
        </div>
      </div>
    </article>
  )
}
